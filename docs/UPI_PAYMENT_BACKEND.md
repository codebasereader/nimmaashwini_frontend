# Pay by UPI, Screenshot on WhatsApp — Backend Spec

**Audience:** Backend team
**Status:** Frontend demo built on branch `upi-manual-payment`. **Nothing here exists on the backend yet.**
**Related:** [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md), [INVOICE_AND_WHATSAPP_BACKEND.md](./INVOICE_AND_WHATSAPP_BACKEND.md)

This replaces the PhonePe gateway. Customers pay the client's UPI ID directly and send the screenshot on WhatsApp, and an admin confirms each payment by hand.

`dev/upiDemoServer.js` is a working example of these endpoints for the local demo. It has no real login check, stock handling or price check, so do not copy it to production.

---

## 1. Flow

1. Checkout calls `POST /api/upi-orders`. The order is saved with **no order number** and the customer sees the scanner and UPI ID set by the admin (§3, Payment settings).
2. The customer taps **Send on WhatsApp**. The message already has the payment reference, name, phone, address, items and amount; they attach the screenshot. Nothing is uploaded to the website.
3. Admin searches the reference in **UPI Payments**, checks the bank account, then confirms or rejects.
4. Confirming assigns the order number and sends the WhatsApp confirmation with the invoice automatically.

| `status` | Meaning | `paymentStatus` |
|---|---|---|
| `awaiting_payment` | Order placed, nothing sent yet | `initiated` |
| `under_review` | Customer opened WhatsApp from the payment page (they may not have sent it) | `initiated` |
| `confirmed` | Admin has seen the money | `COMPLETED` |
| `rejected` | Admin could not verify it; the customer may send proof again | `initiated` |
| `cancelled` | Admin cancelled a confirmed order; its number is free again | `COMPLETED` |

A `confirmed` order can only move to `cancelled`, which is final. Every other status can move to `under_review`, `confirmed` or `rejected`. Cancel, change number and resend use the normal order endpoints in [ORDER_ACTIONS_BACKEND.md](./ORDER_ACTIONS_BACKEND.md).

## 2. Data

Use the existing `orders` collection, so that Orders, Customer Data, Insights, GSTR-1 and labels work without changes. Keep the values above in a separate field, `upiStatus`, and return it as `status` from these endpoints. That way it does not clash with the order's own `pending / completed / cancelled` status.

```js
paymentMethod:    "upi_manual",
upiStatus:        "awaiting_payment",
reference:        "NA7K3F9Q",  // unique, random, no 0/O/1/I/L; shown to customer and admin
proofMethod:      null,        // "whatsapp" once the customer taps the button
proofSubmittedAt: null,
rejectionReason:  "",
confirmedBy:      null,        // admin user id
paidAt:           null,
```

Indexes: unique `reference`; `{ upiStatus: 1, createdAt: -1 }`.

## 3. Endpoints

All use the normal `{ success, message, data, errors }` envelope.

### Public

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/upi-orders` | Same as `POST /api/orders` | Order (public view) |
| `GET /api/upi-orders/:id` | — | Order (public view), `Cache-Control: no-store` |
| `POST /api/upi-orders/:id/proof` | `{ method: "whatsapp" }` | Order (public view) |
| `GET /api/payment-settings` | — | `{ upiId, upiName, qrImage }` only |

- **`:id` must be impossible to guess** (a random UUID, not a Mongo `_id`), because these pages have no login.
- **Take prices from the database, never from the request.** Validate and reserve stock exactly as `POST /api/orders` does.
- **Public view:** `id`, `reference`, `status`, `paymentStatus`, `orderNumber` (only when confirmed), `proofMethod`, `rejectionReason`, `items`, totals, dates and `customer` with phone and address masked, as in `/orders/confirmation`.
- **Proof:** set `proofMethod: "whatsapp"`, `proofSubmittedAt` and `upiStatus: "under_review"`. Calling it again is harmless. Return `409` once the order is confirmed or cancelled.
- Rate-limit create and proof by IP.

### Admin (admin login required)

| Endpoint | Body | Returns |
|---|---|---|
| `GET /api/admin/upi-orders` | — | `{ items }`, newest first, full customer details |
| `GET /api/admin/upi-orders/:id` | — | Full order |
| `POST /api/admin/upi-orders/:id/confirm` | `{}` | Full order |
| `POST /api/admin/upi-orders/:id/reject` | `{ reason }` (required) | Full order |
| `GET /api/admin/payment-settings` | — | Settings below |
| `PUT /api/admin/payment-settings` | Settings below | Saved settings |

The demo screen loads the full list and has no pages. Before launch, add `status`, `fromDate`, `toDate` (order date, IST, both included, optional), `page` and `limit` plus a count for each status, and tell the frontend team so the screen can use them. Search must match the reference, phone, name and order number.

### Payment settings

Edited in the admin under **Master Data → Payment & Invoice**. One document:

```js
{
  upiId:   "name@bank",   // required, /^[\w.-]{2,}@[a-z][a-z0-9]+$/i
  upiName: "ASHWINI NATURAL PRODUCTS", // required, exactly as the UPI app shows it
  qrImage: "",            // scanner picture; "" = the site makes a QR from upiId
  invoice: {
    signatureImage: "",
    bank: { name: "", accountNumber: "", ifsc: "", branch: "" }
  }
}
```

- `PUT` receives pictures as data URLs (JPG or PNG, shrunk by the browser; allow about 5 MB in total). Check the real file type from the first bytes and store them in S3. `PUT` may also receive back the URL that `GET` returned, which means "unchanged". `""` means "remove".
- Return `qrImage` as an image URL. Return `signatureImage` only to admins, as a data URL or a short-lived signed URL whose CORS rule allows the admin site, because the browser reads it to build the PDF.
- **The public endpoint must never return `invoice`** (bank account and signature).
- **Whoever changes `upiId` or `qrImage` decides where all customer money goes.** Allow it only for the owner/super-admin role, and log who changed it, when, and the old and new values. Alerting the owner on each change is strongly recommended.
- Send `Cache-Control: no-store` on the public endpoint so an old UPI ID is never shown.

## 4. Confirm: exactly once

Do this in one transaction, using `allocateOrderNumber` from [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md) §4.2:

1. Update the order only if `upiStatus` is not `confirmed` or `cancelled`. Set `upiStatus: "confirmed"`, `paymentStatus: "COMPLETED"`, `status: "completed"`, `paidAt` and `confirmedBy`. If nothing matched, return `409`.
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
- The same screenshot can be sent for two orders. Match each order to its own bank credit by amount, time and reference.
- Record who confirmed or rejected each order, and when.

## 7. Switching it on

1. Backend builds and tests the endpoints above.
2. In `config.js`, set `UPI_API_URL` to `API_URL`.
3. In `src/lib/upiPayment.js`, remove the `import.meta.env.DEV` check from `UPI_ENABLED`.
4. Set `VITE_UPI_PAYMENTS=true` for the production build.
5. Enter the real UPI ID, name, scanner, bank details and signature in the admin. Scan the saved scanner and check the name.
6. Test one real payment from start to finish before launch.

## 8. Tests

- [ ] Changing the price in the browser does not change the amount to pay.
- [ ] An unpaid, under-review or rejected order has no order number.
- [ ] Double confirm gives one number, one WhatsApp message and a `409`.
- [ ] Cancelling a confirmed order frees its number, and it cannot be confirmed again.
- [ ] A rejected customer can send proof again and then be confirmed.
- [ ] The public settings endpoint returns no bank details or signature.
- [ ] A normal admin cannot change the UPI ID, and every change is logged.
- [ ] A changed UPI ID shows on the payment page immediately.
- [ ] A PDF renamed to `.jpg` is refused as a scanner.
- [ ] A confirmed order appears in Orders, Customer Data, Insights and GSTR-1 with the same number.
