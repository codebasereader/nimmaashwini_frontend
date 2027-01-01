# Backend Work Pending

**Date:** 1 Jan 2027. Start here, and build in this order.

1. **Order numbers without gaps** — [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md)
   Give a number only when the payment is completed. Includes a one-time migration. Needed for the live site now, with or without UPI.
2. **New WhatsApp template** — [INVOICE_AND_WHATSAPP_BACKEND.md](./INVOICE_AND_WHATSAPP_BACKEND.md) §3
   Submit it to MSG91/Meta early, because approval takes time.
3. **Invoice PDF, sent on WhatsApp** — [INVOICE_AND_WHATSAPP_BACKEND.md](./INVOICE_AND_WHATSAPP_BACKEND.md)
   Create, save and attach the invoice when an order is confirmed.
4. **Payment settings** — [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md) §3
   UPI ID, scanner, bank details and signature, edited in the admin.
5. **UPI orders and admin confirmation** — [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md)
   Create the order, mark the screenshot as sent on WhatsApp, confirm or reject.

The black and white label needs no backend work.

**Needed from the client:** real UPI ID, account name and scanner; bank details for the invoice; HSN codes; how long to hold stock for an unpaid UPI order (suggested: 24 hours).
