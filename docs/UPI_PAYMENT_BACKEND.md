# Pay by UPI with Screenshot — Backend Spec

**Audience:** Backend team
**Status:** Frontend demo built on branch `upi-manual-payment`. **Nothing here exists on the backend yet.**
**Related:** [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md), [WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md](./WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md)

This replaces the PhonePe gateway. Customers pay the client's UPI ID directly and send a screenshot, and an admin confirms each payment by hand.

`dev/upiDemoServer.js` is a working example of these endpoints for the local demo. It has no real login check, stock handling or price check, so do not copy it to production.

---

## 1. Flow

1. Checkout calls `POST /api/upi-orders`. The order is saved with **no order number** and the customer sees the QR code and UPI ID.
2. The customer uploads a screenshot, or chooses to send it on WhatsApp.
3. Admin opens **UPI Payments**, checks the bank account, then confirms or rejects.
4. Confirming assigns the order number and sends the WhatsApp confirmation automatically.

| `status` | Meaning | `paymentStatus` |
|---|---|---|
| `awaiting_payment` | Order placed, nothing sent yet | `initiated` |
| `under_review` | Screenshot uploaded, or customer chose WhatsApp | `initiated` |
| `confirmed` | Admin has seen the money | `COMPLETED` |
| `rejected` | Admin could not verify it; the customer may send proof again | `initiated` |

`confirmed` is final. Every other status can move to `under_review`, `confirmed` or `rejected`.

## 2. Data

Use the existing `orders` collection, so that Orders, Customer Data, Insights, GSTR-1 and labels work without changes. Keep the values above in a separate field, `upiStatus`, and return it as `status` from these endpoints. That way it does not clash with the order's own `pending / completed / cancelled` status.

```js
paymentMethod:    "upi_manual",
upiStatus:        "awaiting_payment",
reference:        "NA7K3F9Q",  // unique, random, no 0/O/1/I/L; shown to customer and admin
proofMethod:      null,        // "upload" | "whatsapp"
utr:              "",          // optional, 12 digits
screenshotKey:    null,        // private S3 key
proofSubmittedAt: null,
rejectionReason:  "",
confirmedBy:      null,        // admin user id
paidAt:           null,
```

Indexes: unique `reference`; `{ upiStatus: 1, createdAt: -1 }`; non-unique `utr`.

## 3. Endpoints

All use the normal `{ success, message, data, errors }` envelope.

### Public

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/upi-orders` | Same as `POST /api/orders` | Order (public view) |
| `GET /api/upi-orders/:id` | — | Order (public view), `Cache-Control: no-store` |
| `POST /api/upi-orders/:id/proof` | `{ method, screenshot?, utr? }` | Order (public view) |

- **`:id` must be impossible to guess** (a random UUID, not a Mongo `_id`), because these pages have no login.
- **Take prices from the database, never from the request.** Validate and reserve stock exactly as `POST /api/orders` does.
- **Public view:** `id`, `reference`, `status`, `paymentStatus`, `orderNumber` (only when confirmed), `proofMethod`, `utr`, `rejectionReason`, `items`, totals, dates and `customer` with phone and address masked, as in `/orders/confirmation`. Never return the screenshot.
- **Proof:** `method` is `upload` or `whatsapp`. For `upload`, `screenshot` is a data URL (`data:image/jpeg;base64,…`). The browser shrinks it first, so allow about 5 MB and return `413` above that.
  - Check the real file type from its first bytes, and accept only JPG, PNG and WebP.
  - Store it in a **private** S3 location. It contains personal bank details, so it must never have a public URL.
  - Sending proof again replaces the old one. If a screenshot is already uploaded, a later `whatsapp` call must not hide it.
  - Return `409` once the order is confirmed.
- Rate-limit create and proof by IP.

### Admin (admin login required)

| Endpoint | Body | Returns |
|---|---|---|
| `GET /api/admin/upi-orders` | — | `{ items }`, newest first, full customer details, no screenshots |
| `GET /api/admin/upi-orders/:id` | — | Full order plus `screenshot` (short-lived signed URL, about 5 minutes) |
| `POST /api/admin/upi-orders/:id/confirm` | `{}` | Full order |
| `POST /api/admin/upi-orders/:id/reject` | `{ reason }` (required) | Full order |

The demo screen loads the full list and has no pages. Before launch, add `status`, `page` and `limit` plus a count for each status, and tell the frontend team so the screen can use them.

## 4. Confirm: exactly once

Do this in one transaction, using `allocateOrderNumber` from [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md) §4.2:

1. Update the order only if `upiStatus` is not `confirmed`. Set `upiStatus: "confirmed"`, `paymentStatus: "COMPLETED"`, `status: "completed"`, `paidAt` and `confirmedBy`. If nothing matched, return `409`.
2. Assign the order number and commit the stock.
3. **After the commit**, queue the WhatsApp confirmation through the existing `enqueueOrderConfirmation(orderId)`, with its unique `(orderId, type)` guard.

A WhatsApp failure must not undo the confirmation. Return the usual `whatsappConfirmation` object so the admin can see whether it was sent.

Two admins, or a double click, must produce one number and one message.

## 5. Stock and expiry

Admins need time to check payments, so the PhonePe expiry job must **not** handle these orders.

- `awaiting_payment`: release the stock after a set time (suggestion: 24 hours; the client should confirm).
- `under_review`: never expire automatically, because the customer may have paid.
- If stock was released and the payment is confirmed later, reserve it again. If none is left, return `422` with a clear message.

## 6. Fraud checks

- A screenshot is not proof of payment. Only an admin who has seen the money in the bank may confirm.
- If the same `utr` is already on another order, return `duplicateUtr: true` in the admin detail. The frontend does not show this yet.
- Record who confirmed or rejected each order, and when.

## 7. Switching it on

1. Backend builds and tests the endpoints above.
2. In `config.js`, set `UPI_API_URL` to `API_URL`.
3. In `src/lib/upiPayment.js`, remove the `import.meta.env.DEV` check from `UPI_ENABLED`.
4. Set `VITE_UPI_PAYMENTS`, `VITE_UPI_ID`, `VITE_UPI_NAME` and `VITE_UPI_PHONE` for the production build.
5. Test one real payment from start to finish before launch.

## 8. Tests

- [ ] Changing the price in the browser does not change the amount to pay.
- [ ] An unpaid, under-review or rejected order has no order number.
- [ ] Double confirm gives one number, one WhatsApp message and a `409`.
- [ ] A rejected customer can send proof again and then be confirmed.
- [ ] The screenshot cannot be opened without an admin login.
- [ ] A PDF renamed to `.jpg` is refused.
- [ ] A confirmed order appears in Orders, Customer Data, Insights and GSTR-1 with the same number.
