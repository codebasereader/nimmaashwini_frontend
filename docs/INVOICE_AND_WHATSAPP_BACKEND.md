# Invoice PDF and WhatsApp Attachment — Backend Spec

**Audience:** Backend team
**Status:** The PDF design is built and can be downloaded in the local demo. **Creating it on the server and sending it on WhatsApp is not built yet.**
**Related:** [ORDER_NUMBER_AFTER_PAYMENT.md](./ORDER_NUMBER_AFTER_PAYMENT.md), [WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md](./WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md), [UPI_PAYMENT_BACKEND.md](./UPI_PAYMENT_BACKEND.md)

---

## 1. What is needed

When an order is confirmed, create its tax invoice PDF and send it with the WhatsApp confirmation, in **one** message.

- Only for `COMPLETED` orders that have an `orderNumber` and are not cancelled. The invoice number **is** the order number.
- Rupee orders only. Other currencies need a separate design.
- Same layout as the client's existing invoice.

Finish the order number change first. Otherwise invoices will have gaps in their numbers.

## 2. Creating the PDF

Reuse the frontend code, so that the admin download and the WhatsApp file are identical. Copy `src/lib/invoice/` (except `downloadInvoice.js`), `src/lib/gst.js` and `src/assets/invoice/logo.jpg`. The code is ES modules and runs in Node.

```bash
npm i pdf-lib @pdf-lib/fontkit regenerator-runtime @expo-google-fonts/inter @expo-google-fonts/noto-sans-kannada
```

```js
const pdf = await buildInvoicePdf({
  orders: [order],          // the order as returned by GET /api/admin/orders/:id
  seller: { bank },         // from payment settings; empty fields are not printed
  fonts: { regular, semibold, bold, kannada, kannadaBold }, // TTF file bytes
  logo,                     // JPG bytes
  signature,                // { bytes, type: "image/jpeg" | "image/png" } or null
});                         // → Uint8Array, about 600 KB
```

Font files, inside `node_modules/@expo-google-fonts/`:

| Name | File |
|---|---|
| `regular` | `inter/400Regular/Inter_400Regular.ttf` |
| `semibold` | `inter/600SemiBold/Inter_600SemiBold.ttf` |
| `bold` | `inter/700Bold/Inter_700Bold.ttf` |
| `kannada` | `noto-sans-kannada/400Regular/NotoSansKannada_400Regular.ttf` |
| `kannadaBold` | `noto-sans-kannada/700Bold/NotoSansKannada_700Bold.ttf` |

Load fonts and logo once per Lambda container. Kannada names and addresses work; characters in other scripts print as `?`.

### Order fields used

`orderNumber`, `paidAt` (falls back to `orderDate`, then `createdAt`), `totalAmount`, `taxType`, `customer` (`name`, `contactNumber`, `address`, `landmark`, `city`, `state`, `pincode`), and for each item: `name`, `variantLabel`, `quantity`, `unitPrice`, `lineTotal`, `taxRate`, `taxable`, `taxAmount`, `cgstAmount`, `sgstAmount`, `igstAmount`, `hsn`, `unit`.

- Karnataka orders show CGST + SGST; other states show IGST.
- If an old order has no saved tax split, it is worked out from the GST-inclusive price.
- **HSN:** catalog products have no HSN code today, so the invoice prints "-", as the client's current invoice does. Recommended: add `hsn` to catalog products and save it on each order line at the time of sale. The client's accountant should confirm the codes.

### Saving

- Save the PDF once in a **private** S3 location, for example `invoices/2027/<orderId>/JAN-27-150049.pdf`. The order id is needed because a cancelled order's number is used again. Store `invoiceKey` and `invoiceCreatedAt` on the order.
- Reuse the saved file for resends. Changing the bank details or signature later must not change an invoice already sent.

## 3. WhatsApp

Create a **new, separate template**. Keep the current one, `order_confirmation_with_delivery`, running until the new one is approved, then retire it. Submit the new one now, because Meta's approval takes time.

The new template is the current message **exactly as it is**, with two additions:

1. The **invoice PDF** attached at the top (document header). Every customer gets their own invoice in the same message.
2. The **WhatsApp Channel message**, near the end, just before the Instagram link.

Do not edit the current template: an edited template goes back for approval, and order messages could stop meanwhile.

| Setting | Value |
|---|---|
| Name | `order_confirmation_with_invoice` (suggested) |
| Category | Utility (see the warning below) |
| Language | Same as the current template |
| Header | **Document**. For the sample, upload `SAMPLE_INVOICE.pdf` (made-up customer) |
| Body | Text below, with the same variables `{{1}}` to `{{6}}` as today |
| Button | Same website button |

Body below. Before submitting, compare it with the live template in MSG91. If the live wording differs, keep the live wording and add only the channel message. If the live template already has the Instagram link, do not add it twice.

```
Hello {{1}}, your order is confirmed! 🎉

Thank you for shopping with Ashwini Natural Products. Here is your order summary:

Order No: {{2}}
Items: {{3}}
Amount Paid: {{4}}
Delivery Address: {{5}}
Expected Delivery: {{6}}

Our team is carefully packing your products. Please keep your phone reachable for the delivery partner's call.

For any help, contact us on whatsapp : +91 6363250586.

Please follow our official WhatsApp Channel to read the customer experiences and reviews (Customer Reviews) that we share every day. ❤️🙏
https://whatsapp.com/channel/0029VakCdrR42DcawpMTQ11J

Instagram: https://www.instagram.com/ashwininaturalproducts/
```

**Warning:** the invitation to follow a channel is promotional. Meta may approve this template as **Marketing** instead of Utility. Marketing messages cost more, and customers who have opted out of marketing will not get them. If that happens, tell the client before using it. The safe choice is to keep the order confirmation without the last two parts.

When sending, add the document to the components. Check the exact field names in the MSG91 dashboard:

```json
"header_1": {
  "type": "document",
  "value": "<signed S3 URL>",
  "filename": "Invoice_JAN-27-150049.pdf"
}
```

- Use a signed URL that expires (suggestion: 24 hours, longer than all retries). Create a new one for each attempt. Never make the file public: it has the customer's address and phone.

### Switching from the old template to the new one

1. Submit the new template. Customers keep getting the old one, without the invoice. Leave `WHATSAPP_ATTACH_INVOICE=false`.
2. Build the invoice PDF and the document header (§2 and above), and wait for the status **Approved**.
3. Send the new template to the team's own numbers. Check that the PDF opens, the details are right and the channel link works.
4. In one change, set `MSG91_TEMPLATE_NAME=order_confirmation_with_invoice` and `WHATSAPP_ATTACH_INVOICE=true`. All new messages and all resends, for website, UPI and manual orders, now use the new template.
5. Watch it for about a week. If there is a problem, set both values back.
6. Then **delete the old template** in MSG91/Meta, and remove its name and the switch from the code. Meta may not allow a deleted name to be used again for some time, so do this last.

Do not send the new message again to customers who already got the old one.

If Meta rejects the new template, keep the old one running and tell the client the reason.

## 4. Order of steps

1. Confirm the payment and assign the number, in one transaction.
2. **After the commit**, queue the confirmation through the existing `enqueueOrderConfirmation(orderId)` with its unique `(orderId, type)` guard.
3. The worker creates and saves the PDF (or reuses `invoiceKey`), then sends the message.

- A PDF or WhatsApp failure must **never** undo or delay the order confirmation.
- If the PDF cannot be created, retry. The new template cannot be sent without a file. After the last attempt, mark the confirmation `FAILED` with the reason, so that the admin sees it and can press Resend. While the old template still exists, it may be sent instead.
- One order gets one message, even after a double click, a repeated webhook or a retry.
- Manual orders now get this message too ([ORDER_ACTIONS_BACKEND.md](./ORDER_ACTIONS_BACKEND.md) §6). International orders still get no automatic message.
- Nothing is sent for a cancelled order, including resends.
- This applies to PhonePe and UPI orders alike.

## 5. Endpoints

| Endpoint | Returns |
|---|---|
| `GET /api/admin/orders/:id/invoice` | The saved PDF (`application/pdf`), created if missing. `409` if the order is unpaid or cancelled. |
| `GET /api/admin/orders/:id` | Add `invoiceCreatedAt`, and `attachment: "Invoice_….pdf"` inside `whatsappConfirmation` |

Admin login required. Do not add a public invoice link.

Older paid orders: create their PDF on first download. **Do not send them on WhatsApp again.**

The admin buttons currently create the PDF in the browser. Once the first endpoint exists, tell the frontend team so they download the saved file instead.

## 6. Tests

- [ ] Karnataka order: CGST + SGST, and the taxable amount plus tax equals the total.
- [ ] Order from another state: IGST, with the correct state code.
- [ ] Kannada name and address print correctly.
- [ ] An order with many items continues on page 2.
- [ ] Unpaid order: no invoice, `409`.
- [ ] Confirming twice: one PDF, one message.
- [ ] The new message has the invoice, the same text as before, and the channel message before the Instagram link.
- [ ] Before the switch customers get the old template; after it, every message and resend uses the new one.
- [ ] After the old template is deleted, nothing in the code still uses it.
- [ ] WhatsApp down: the order is still confirmed, and the message is retried.
- [ ] The number matches on the invoice, WhatsApp message, admin and GSTR-1.
- [ ] The PDF opens on a real phone from WhatsApp.
- [ ] The S3 file cannot be opened without a signed URL.
