# Resend WhatsApp Confirmation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Executing inline.

**Goal:** Show WhatsApp confirmation status in the admin order drawer and let admins resend it.

**Architecture:** Pure display rules in `lib/`, one API call + thunks in the existing orders slice, one new section component rendered by `OrderDetailDrawer`.

**Spec:** `docs/superpowers/specs/2026-11-30-whatsapp-resend-design.md`

## Global Constraints

- `POST /admin/orders/{id}/whatsapp-confirmation/resend`; body `{ "confirmPossibleDuplicate": true }` only after the admin agrees, else `{}`.
- Button only when `canResend === true` and role is `admin`.
- No test suite or new dependencies; no commits unless asked; no real resend during verification.

## Review Focus

- Admin opens another order while a resend is running: the result must not land on it.
- 409 "confirmation required" on a stale view: dialog appears, no error text.
- 409 for already sent: message stays visible while the order refreshes.
- 404: section hidden, message kept.
- `staff` / `viewer` or read-only drawer: no button.

### Task 1: Rules and data

**Files:** Create `src/lib/whatsappConfirmation.js`; modify `src/api/adminOrders.js`, `src/store/slices/adminOrdersSlice.js`.

**Produces:**
- `getWhatsAppBadge(status) -> { label, tone: "grey"|"green"|"red" }`
- `getWhatsAppErrorText(lastError) -> string | null`
- `getResendOutcome(confirmation) -> { tone, text }`
- `resendWhatsAppConfirmation(id, { confirmPossibleDuplicate }, token)`
- thunk `resendOrderWhatsApp({ id, confirmPossibleDuplicate })`, rejects with `{ message, status, errors }`
- thunk `refreshAdminOrder(id)`: reload without touching `detailStatus`

- [x] Scratchpad `node:assert` script for the three rules; see it fail, implement, see it pass.
- [x] Reducers apply results only when `state.selected` has the same id.
- [x] Scratchpad script driving the real thunks with a faked `fetch`.

### Task 2: UI

**Files:** Create `src/admin/pages/orders/WhatsAppConfirmationSection.jsx`; modify `OrderDetailDrawer.jsx`, `src/admin/components/ConfirmDialog.jsx` (`loadingLabel`, default "Deleting...").

**Consumes:** Task 1. `<WhatsAppConfirmationSection key={order.id} order={order} readOnly={readOnly} />`

- [x] Build the section and dialog.
- [x] `npm run lint`; drive the running app in a browser with all API calls faked.
