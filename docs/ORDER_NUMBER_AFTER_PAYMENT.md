# Order Number Only After Payment — Backend Change

**Audience:** Backend team
**Priority:** High. The site is live, and every failed or abandoned payment uses up a GST invoice number.
**Date:** 1 Jan 2027
**Supersedes:** the allocation timing in [INVOICE_NUMBER_SCHEMA.md](./INVOICE_NUMBER_SCHEMA.md) §5 and [BACKEND_ORDER_CONCURRENCY_AND_SCALING.md](./BACKEND_ORDER_CONCURRENCY_AND_SCALING.md) §4. The `MON-YY-N` format does not change.

---

## 1. Problem

`orderNumber` is also the invoice number. It is currently assigned by `POST /api/orders`, before the customer pays, so unpaid orders leave gaps in the paid invoice series.

Checked on the live Orders page on 1 Jan 2027: 49 orders, of which 27 were `COMPLETED` and 22 `FAILED`. Paid orders run from `JAN-27-150001` to `JAN-27-150048`, with **21 numbers missing in between**, all used by unpaid orders.

Example of what must happen instead:

| Order | Payment | Today | Required |
|---|---|---|---|
| A | COMPLETED | 0030 | 0030 |
| B | FAILED | 0031 | none |
| C | FAILED | 0032 | none |
| D | COMPLETED | **0033** | **0031** |

This is only a snapshot. The migration in §5 must read the current data and not use this list.

## 2. Required behaviour

1. An order gets an `orderNumber` **only when `paymentStatus` becomes `COMPLETED`**.
2. `initiated`, `PENDING`, `FAILED`, `EXPIRED` and unpaid cancelled orders have **no** `orderNumber`.
3. Future paid orders continue from the **highest paid number**, with no gaps from then on. The old gaps stay as they are. (To fill the old gaps as well, see the switch in §5.)
4. **Never change the number of an order that is already paid.** Those customers have received it on WhatsApp.
5. Once assigned, a number is permanent, even if the paid order is later cancelled or refunded.
6. Manual orders (`POST /api/admin/orders`) are created as `COMPLETED`, so they still get a number at creation, from the same series.

Using the snapshot above, the next paid orders would get `150049`, `150050`, `150051`, and so on, however many payments fail in between.

## 3. Schema and indexes

```js
orderNumber:   { type: String },   // no longer required; leave it ABSENT when unpaid (not null or "")
orderSequence: { type: Number },   // new: the numeric part, e.g. 150006
```

```js
// Replace the existing unique index. With a plain one, two unpaid orders would clash on the missing value.
db.orders.createIndex({ orderNumber: 1 },
  { unique: true, partialFilterExpression: { orderNumber: { $type: "string" } } });

db.orders.createIndex({ orderSequence: 1 },
  { unique: true, partialFilterExpression: { orderSequence: { $type: "number" } } });
```

`orderSequence` lets the allocator skip numbers that are already taken, even after the month prefix changes.

## 4. Code changes

### 4.1 `POST /api/orders`

- Do not allocate a number, and do not touch the invoice counter.
- Leave `orderNumber` out of the response. The frontend only needs `id` and `checkoutPageUrl`.
- Send PhonePe the order id as `merchantOrderId`, never `orderNumber`.

### 4.2 Allocator (shared by online and manual orders)

```js
async function allocateOrderNumber(session) {
  for (;;) {
    const before = await InvoiceSettings.findOneAndUpdate(
      { _id: "default" },
      { $inc: { nextSequence: 1 } },
      { new: false, session },
    );
    const sequence = before.nextSequence;
    if (await Order.exists({ orderSequence: sequence }).session(session)) continue; // taken: skip it

    const orderNumber = `${monthYearPrefixIST()}-${sequence}`; // e.g. JAN-27-150006, computed now, in IST
    await InvoiceSettings.updateOne(
      { _id: "default" },
      { $set: { lastIssuedInvoiceNumber: orderNumber, updatedAt: new Date() } },
      { session },
    );
    return { orderNumber, orderSequence: sequence };
  }
}
```

### 4.3 `finalizePayment`: assign the number exactly once

The webhook, `check-status`, retry and the expiry job must all use this one function. Mark the order paid and assign its number in **one transaction**:

```js
let won = false;
await session.withTransaction(async () => {
  won = false; // withTransaction can run this callback more than once
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: { $ne: "COMPLETED" } },
    { $set: { paymentStatus: "COMPLETED", paidAt: new Date() /* + the existing fields */ } },
    { new: true, session },
  );
  if (!order) return; // another caller already finalised it

  if (!order.orderNumber) {
    const number = await allocateOrderNumber(session);
    await Order.updateOne({ _id: orderId }, { $set: number }, { session });
  }
  won = true;
});

// Only after the commit, so the message always contains the final number.
if (won) await enqueueOrderConfirmation(orderId);
```

- If the transaction fails, nothing is saved and no number is used. Return a 5xx so that PhonePe retries the webhook. `check-status` and the expiry job also pick it up.
- A failed order that is retried and paid gets its number at that point.
- `GET /api/orders/confirmation` must never return `COMPLETED` without an `orderNumber`.

### 4.4 Manual orders

Call the same `allocateOrderNumber(session)` in the same transaction as the insert, and save both fields.

### 4.5 Endpoints that read the number

| Endpoint | Change |
|---|---|
| `GET /api/admin/orders`, `/:id` | Leave `orderNumber` out for unpaid orders. They must still be listed, and search by name, phone and city must still work. |
| `GET /api/admin/orders/export` | Leave the "Order #" cell blank for unpaid orders. |
| Customer detail `orders[]` | Leave `orderNumber` out for unpaid orders. Sort by `orderDate`, then `_id`. |
| `GET /api/orders/confirmation` | Return `orderNumber` only when `COMPLETED`. |
| GSTR-1 | No rule change: it already needs `status = completed` and `paymentStatus = COMPLETED`. Check that every row has a number. |
| `GET /api/admin/invoice-settings` | `nextInvoiceNumber` must be the number that will **really** be issued next: start at `nextSequence` and skip any `orderSequence` already taken. |
| `PUT /api/admin/invoice-settings` | Return `409` if that sequence is already on an order, in any month. |

Also check for code that assumes `orderNumber` always exists, such as logs, emails, WhatsApp resend and sorting.

## 5. One-time migration

Back up `orders` and `invoiceSettings` first. Then, in this order:

1. Replace the `orderNumber` index and add the `orderSequence` index (§3).
2. Deploy the code in §4.
3. Run the migration once, straight after the deploy. Run it as a dry run first and check the printed list.

```js
const FIRST_LIVE_SEQUENCE = 150001; // earlier test numbers are not reused
// false: continue after the last paid number (default).
// true:  give the old unpaid numbers to the next paid orders first, lowest first.
const REUSE_OLD_GAPS = false;
const seqOf = (n) => Number(/^[A-Z]{3}-\d{2}-(\d{1,9})$/.exec(n || "")?.[1]);

// A. Paid orders: store the sequence only. orderNumber is NOT changed.
for await (const o of Order.find({ paymentStatus: "COMPLETED", orderNumber: { $type: "string" } })) {
  const seq = seqOf(o.orderNumber);
  if (seq >= FIRST_LIVE_SEQUENCE) {
    await Order.updateOne({ _id: o._id }, { $set: { orderSequence: seq } });
  }
}

// B. Unpaid orders: take the number back.
const released = [];
for await (const o of Order.find({ paymentStatus: { $ne: "COMPLETED" }, orderNumber: { $type: "string" } })) {
  const seq = seqOf(o.orderNumber);
  // The filter is checked again here in case the customer pays while this runs.
  const old = await Order.findOneAndUpdate(
    { _id: o._id, paymentStatus: { $ne: "COMPLETED" } },
    { $unset: { orderNumber: "", orderSequence: "" } },
  );
  if (old && seq >= FIRST_LIVE_SEQUENCE) released.push(seq);
}

// C. Order paid during step B, before its number was removed: store its sequence too.
//    Run step A again here.

// D. Set the counter. The allocator skips any number that is already taken.
const last = await Order.findOne({ orderSequence: { $type: "number" } }).sort({ orderSequence: -1 });
const afterLastPaid = last ? last.orderSequence + 1 : FIRST_LIVE_SEQUENCE;
const next = REUSE_OLD_GAPS ? Math.min(afterLastPaid, ...released) : afterLastPaid;
await InvoiceSettings.updateOne({ _id: "default" }, { $min: { nextSequence: next } });
```

With `REUSE_OLD_GAPS = true`, a reused number has a later invoice date than the number after it (`150006` dated after `150048`). Use it only if the client and their accountant ask for it. Never renumber paid orders to tidy this up.

- Steps A to C must finish before D. Otherwise the allocator cannot see which numbers are taken.
- Keep a log of each released number with its order id.
- If the numeric part is stored under a different field than `nextSequence`, adjust the code to match.
- If an unpaid order was ever sent its number on WhatsApp, leave that order out and report it. By design, this should never have happened.

## 6. Tests before closing

- [ ] Start a checkout and abandon it: no `orderNumber`, and `nextInvoiceNumber` does not change.
- [ ] Failed payment: no number. Retry and pay: it gets the next number.
- [ ] Webhook and `check-status` arriving together for one order: one number, one WhatsApp message.
- [ ] 20 payments completing at the same time: 20 different numbers, none skipped.
- [ ] Two or more unpaid orders can exist together, with no duplicate-key error.
- [ ] A manual order gets the next number from the same series.
- [ ] After the migration, every already-paid order has **exactly** the number it had before.
- [ ] After the migration, the next paid order gets the highest paid number + 1.
- [ ] Pay one order, let two fail, pay another: the two paid orders have consecutive numbers.
- [ ] The WhatsApp message, the success page, the admin page and GSTR-1 all show the same number.

## 7. Frontend status

The frontend shows `orderNumber` only when `paymentStatus` is `COMPLETED` (or for a manual order), on the orders list, order details, customer details, browser-built Excel and payment pages. Unpaid orders show "—", and the payment page shows the payment reference instead. It works before and after this backend change, with no field renames.

Hiding the number does **not** stop it being used up. Only this backend change does.
