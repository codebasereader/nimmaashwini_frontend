# Resend WhatsApp order confirmation (admin) — design

Status: approved 2026-11-30. API contract: `FRONTEND_WHATSAPP_RESEND.md` (backend guide, 2026-11-30).

**Intent.** When a paid order's WhatsApp confirmation fails, an admin can see why and resend it,
without accidentally messaging the customer twice.

**Goals.** A "WhatsApp confirmation" section in the order drawer (`OrderDetailDrawer`; there is no
order detail page): status badge, sent time, friendly error text, resend history, Resend button,
duplicate-warning dialog.

**Non-goals.** Showing status on the orders list; a toast system; any storefront change.
**Anti-goal.** Sending a possible duplicate without the admin agreeing first.

**Constraints.** Existing `apiRequest` / Redux patterns. Resend is for role `admin` only. No test
suite, and verification must not message a real customer.

**Approaches.**
1. API function + thunk in `adminOrdersSlice` + own component (picked: follows the admin pattern,
   keeps the stored order current).
2. Call the API directly from the drawer (shorter, but breaks the pattern and leaves the store stale).

**Decisions.**
- Section hidden when `whatsappConfirmation` is `null`.
- Button only when `canResend` and `user.role === "admin"`; spinner while sending.
- Duplicate dialog before sending when `requiresDuplicateConfirmation`, or after a 409 with
  `errors.confirmPossibleDuplicate === "required"`.
- Result and error messages appear inside the section.
- Other errors: show the message and refresh the order without blanking the drawer. 404 hides the
  section but keeps the message.
- A late reply is never applied to a different order.
- Customers page (read-only drawer): status shown, no button.
- `ConfirmDialog` gets a configurable busy label.

**Left to the builder.** Component layout, naming, exact wording beyond the guide's.
