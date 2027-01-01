# Backend Work Pending

**Date:** 1 Jan 2027. Start here, and build in this order.

1. **Order numbers without gaps** — [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md)
   Give a number only to paid orders. Numbers that were skipped, cancelled or deleted go to later orders. Includes a one-time migration. Needed for the live site now.
2. **New WhatsApp template** — [INVOICE_AND_WHATSAPP_BACKEND.md](./INVOICE_AND_WHATSAPP_BACKEND.md) §3
   Same message as today, plus the invoice PDF and the WhatsApp Channel message. Submit it to MSG91/Meta early, because approval takes time. Keep the old template until the new one is approved and working, then delete it.
3. **Cancel, delete, change number, resend** — [ORDER_ACTIONS_BACKEND.md](./ORDER_ACTIONS_BACKEND.md)
   Also sends the WhatsApp confirmation for manual orders.
4. **Invoice PDF, sent on WhatsApp** — [INVOICE_AND_WHATSAPP_BACKEND.md](./INVOICE_AND_WHATSAPP_BACKEND.md)
   Create, save and attach the invoice when an order is confirmed.
5. **Payment settings** — [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md) §3
   UPI ID, scanner, bank details and signature, edited in the admin.
6. **UPI orders and admin confirmation** — [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md)
   Create the order, mark the screenshot as sent on WhatsApp, confirm, reject or cancel.
7. **Live product viewers** — [PRODUCT_VIEWERS_BACKEND.md](./PRODUCT_VIEWERS_BACKEND.md)
   Small and separate; can be done at any time.

**Invoice website changed:** in the backend's copy of `invoiceData.js`, set `website` to `https://nimmaashwini.com/`, so the PDF sent on WhatsApp matches the admin download.

The `invoice-code` folder sent with these files is the code that creates the invoice PDF (item 4). Its paths match `src/` in the frontend project. `SAMPLE_INVOICE.pdf` is for the template approval.

Base rules for the WhatsApp message: [WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md](./WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md).

The black and white label, email change, home page marquee and admin design need no backend work.

**Needed from the client:** HSN codes; how long to hold stock for an unpaid UPI order (suggested: 24 hours). The client has approved using a cancelled order's invoice number again.
