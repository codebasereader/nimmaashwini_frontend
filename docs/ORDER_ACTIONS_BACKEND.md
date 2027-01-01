# Order Actions: Cancel, Delete, Change Number, Resend — Backend Spec

**Audience:** Backend team
**Date:** 1 Jan 2027
**Status:** Admin screens are built and work on local demo data. Cancel exists on the live API but must also free the order number. The rest is **not built yet**.
**Related:** [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md), [WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md](./WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md), [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md)

---

## 1. Endpoints

All need an admin login and use the normal `{ success, message, data }` envelope.

| Endpoint | Body | Returns | New? |
|---|---|---|---|
| `PUT /api/admin/orders/:id/status` | `{ status: "cancelled" }` | Full order | Changed |
| `DELETE /api/admin/orders/:id` | — | `{ id }` | New |
| `PUT /api/admin/orders/:id/phone` | `{ contactNumber, alternateNumber }` | Full order | New |
| `PUT /api/admin/customers/:id/phone` | `{ contactNumber }` | Full customer, with its current `id` | New |
| `POST /api/admin/orders/:id/whatsapp-confirmation/resend` | `{ confirmPossibleDuplicate }` | `whatsappConfirmation` | Changed |

Errors: `400` invalid input, `401` / `403` access, `404` not found, `409` not allowed in this state. Put a sentence the admin can read in `message`; the screen shows it as is.

Log every action: who, when, order id, and the old and new value.

## 2. Cancel

Works for website, manual and UPI orders, including UPI orders already confirmed.

In one transaction:

1. Update only if `status` is not `cancelled`. Otherwise return `409`.
2. Set `status: "cancelled"`, `cancelledAt`, `cancelledBy`. For UPI orders also set `upiStatus: "cancelled"`.
3. Copy `orderNumber` to `cancelledOrderNumber`, then free the number with `releaseOrderNumber` ([ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md) §4.5).
4. Put the stock back, if it was taken for this order.

Also:

- Keep `paymentStatus` as it is. Cancelling does **not** refund the customer or message them.
- Leave cancelled orders out of Insights, customer totals and GSTR-1.
- Drop any WhatsApp confirmation still waiting in the queue. The worker must check the order is not cancelled just before sending.
- Changing a paid order from `cancelled` back to `completed` gives it a **new** number from the allocator, because the old one may be in use. Take the stock again. Do not send WhatsApp automatically.
- If a payment completes on an order that is already cancelled, record the payment but give no number and send no message. Flag it for a refund.

## 3. Delete

- **Manual orders only** (`manual_entry: true`). Return `409` for website and UPI orders, which must be cancelled instead.
- Allowed whether the order is completed or already cancelled.
- Soft delete: set `deletedAt` and `deletedBy`, free the number, and put the stock back unless cancelling already did.
- Hide deleted orders from every list, search, export, customer total, Insights and GSTR-1. `GET /api/admin/orders/:id` returns `404`.
- Suggestion: allow this only for the `admin` role. If so, return `403` for others and tell the frontend team.

## 4. Change number

**On an order**

- India: 10 digits starting with 6 to 9, with an optional `+91` or `0`. Other countries: 7 to 15 digits. The frontend rule is `getPhoneError` in `src/lib/phone.js`.
- `alternateNumber` may be empty, which clears it.
- Update `order.customer`, then move the order to the customer with the new phone (create one if needed), and recalculate totals for both customers.
- Do not send WhatsApp automatically. The admin presses Resend.

**On a customer**

- Changes the number on the customer and on **all** their orders, in one transaction.
- If another customer already has that number, return `409` with a message such as "This number already belongs to Suresh". Do not merge them.
- If the customer `id` comes from the phone, return the new `id`.

An invoice PDF that was already saved stays as it was sent.

## 5. Resend WhatsApp

- Allowed for **every** order with `paymentStatus: "COMPLETED"` that is not cancelled: website, UPI, manual, and older orders that never had a message.
- Return `canResend: true` inside `whatsappConfirmation` for all of them, in both the order list and order details. If there is no record yet, return `{ status: "NOT_SENT", canResend: true }`.
- Always use the order's **current** phone number, and return it as `to`.
- Cancelled, failed or unpaid: `409`.
- Keep the existing rule: if the last attempt timed out, return `409` with `errors: { confirmPossibleDuplicate: "required" }` until the admin confirms.
- Add a short limit, for example one resend per order every 30 seconds, to stop double clicks.

## 6. Manual orders get the message automatically

Manual orders are already paid, so send the same confirmation with the invoice as soon as they are saved.

- Set `WHATSAPP_CONFIRM_MANUAL_ORDERS=true`.
- Queue it after the commit with `enqueueOrderConfirmation(orderId)`, so one order gets one message.
- Do **not** send to manual orders that were saved before this change. The admin can use Resend.
- A WhatsApp failure must not stop the order from being saved.
- International manual orders: same as today, no automatic message.

## 7. Switching it on

Tell the frontend team when this is live. They set `ORDER_TOOLS_ENABLED` to `true` in `src/lib/demoMode.js`.

## 8. Tests

- [ ] Cancel a manual order, a website order and a confirmed UPI order: each loses its number, and the next paid orders use those numbers, lowest first.
- [ ] Cancelling twice, or two admins at once: one cancel, one `409`, stock returned once.
- [ ] Delete a manual order: gone from lists, totals and GSTR-1, and its number is used next.
- [ ] Cancel and then delete the same order: number freed once, stock returned once.
- [ ] Delete a website order: `409`.
- [ ] No other order's number changes during any of this.
- [ ] Change the number, then resend: the message goes to the new number.
- [ ] Change a customer to a number that someone else has: `409`, nothing changed.
- [ ] A new manual order sends one WhatsApp message with the invoice.
- [ ] Cancel straight after confirming: no message is sent if it was still in the queue.
