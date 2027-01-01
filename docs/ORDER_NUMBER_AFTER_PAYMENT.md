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
3. Every new paid order gets the **lowest free number**. Numbers that were skipped in the past are used first, then the series continues after the highest paid number.
4. **Never change the number of an order that is already paid.** Those customers have received it on WhatsApp.
5. When an order is **cancelled** or **deleted**, its number becomes free and goes to a later order (§4.5). No other order changes.
6. Manual orders (`POST /api/admin/orders`) are created as `COMPLETED`, so they still get a number at creation, from the same series.

Using the snapshot above, the next 21 paid orders fill the 21 missing numbers, lowest first, and the one after that gets `150049`.

## 3. Schema and indexes

```js
orderNumber:   { type: String },   // no longer required; leave it ABSENT when unpaid (not null or "")
orderSequence: { type: Number },   // new: the numeric part, e.g. 150006
cancelledOrderNumber: { type: String }, // new: the number a cancelled order had, for reference only, not unique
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

### 4.2 Allocator (shared by online, UPI and manual orders)

`nextSequence` is the lowest number that might be free. The allocator starts there and skips numbers already taken.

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
  if (order.status === "cancelled") return; // paid after it was cancelled: no number, flag for refund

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

### 4.5 Free a number (cancel and delete)

Run this inside the cancel or delete transaction ([ORDER_ACTIONS_BACKEND.md](./ORDER_ACTIONS_BACKEND.md) §2 and §3):

```js
const FIRST_LIVE_SEQUENCE = 150001; // older test numbers are never used again

async function releaseOrderNumber(order, session) {
  if (!order.orderNumber) return;
  await Order.updateOne(
    { _id: order._id },
    {
      $set: { cancelledOrderNumber: order.orderNumber },
      $unset: { orderNumber: "", orderSequence: "" },
    },
    { session },
  );
  if (order.orderSequence >= FIRST_LIVE_SEQUENCE) {
    // $min moves the counter back only when this number is lower.
    await InvoiceSettings.updateOne(
      { _id: "default" },
      { $min: { nextSequence: order.orderSequence } },
      { session },
    );
  }
}
```

A cancelled order that is opened again gets a new number from the allocator, never its old one.

### 4.6 Endpoints that read the number

| Endpoint | Change |
|---|---|
| `GET /api/admin/orders`, `/:id` | Leave `orderNumber` out for unpaid and cancelled orders. Return `cancelledOrderNumber` for cancelled ones, and include it in search. They must still be listed, and search by name, phone and city must still work. |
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
const seqOf = (n) => Number(/^[A-Z]{3}-\d{2}-(\d{1,9})$/.exec(n || "")?.[1]);

// A. Paid orders that are not cancelled: store the sequence only. orderNumber is NOT changed.
for await (const o of Order.find({ paymentStatus: "COMPLETED", status: { $ne: "cancelled" }, orderNumber: { $type: "string" } })) {
  const seq = seqOf(o.orderNumber);
  if (seq >= FIRST_LIVE_SEQUENCE) {
    await Order.updateOne({ _id: o._id }, { $set: { orderSequence: seq } });
  }
}

// B. Unpaid and cancelled orders: take the number back.
const noNumber = { $or: [{ paymentStatus: { $ne: "COMPLETED" } }, { status: "cancelled" }] };
for await (const o of Order.find({ ...noNumber, orderNumber: { $type: "string" } })) {
  // The filter is checked again here in case the customer pays while this runs.
  await Order.updateOne(
    { _id: o._id, ...noNumber },
    {
      $unset: { orderNumber: "", orderSequence: "" },
      ...(o.status === "cancelled" && { $set: { cancelledOrderNumber: o.orderNumber } }),
    },
  );
}

// C. Order paid during step B, before its number was removed: store its sequence too.
//    Run step A again here.

// D. Start looking from the first live number. The allocator skips every number that is taken,
//    so the next paid orders fill the gaps, lowest first.
await InvoiceSettings.updateOne({ _id: "default" }, { $set: { nextSequence: FIRST_LIVE_SEQUENCE } });
```

The client has asked for the old gaps to be filled. Two effects their accountant should know about:

- A reused number has a later invoice date than the number after it (`150006` dated after `150048`). Never renumber paid orders to tidy this up.
- If a cancelled order's invoice was already sent, its number will later be on a **second** customer's invoice too. If that month's GSTR-1 was already filed, ask the accountant before freeing the number.

- Steps A to C must finish before D. Otherwise the allocator cannot see which numbers are taken.
- Keep a log of each released number with its order id.
- If the numeric part is stored under a different field than `nextSequence`, adjust the code to match.
- If an unpaid order was ever sent its number on WhatsApp, leave that order out and report it. By design, this should never have happened.

## 6. Tests before closing

- [ ] Start a checkout and abandon it: no `orderNumber`, and `nextInvoiceNumber` does not change.
- [ ] Failed payment: no number. Retry and pay: it gets the next number.
- [ ] Webhook and `check-status` arriving together for one order: one number, one WhatsApp message.
- [ ] 20 payments completing at the same time: 20 different numbers, none skipped.
- [ ] Cancel or delete an order: the next paid order gets its number, and no other order changes.
- [ ] Cancel two orders: the lower number is used first.
- [ ] Two or more unpaid orders can exist together, with no duplicate-key error.
- [ ] A manual order gets the next number from the same series.
- [ ] After the migration, every already-paid order has **exactly** the number it had before.
- [ ] After the migration, the next paid orders fill the old gaps, lowest first, then continue after the highest number.
- [ ] Pay one order, let two fail, pay another: the two paid orders have consecutive numbers.
- [ ] The WhatsApp message, the success page, the admin page and GSTR-1 all show the same number.

## 7. Frontend status

The frontend shows `orderNumber` only when `paymentStatus` is `COMPLETED` (or for a manual order) and the order is not cancelled, on the orders list, order details, customer details, browser-built Excel and payment pages. Unpaid orders show "—", and the payment page shows the payment reference instead. It works before and after this backend change, with no field renames.

Hiding the number does **not** stop it being used up. Only this backend change does.
