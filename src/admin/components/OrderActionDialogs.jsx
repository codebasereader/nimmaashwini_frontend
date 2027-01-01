import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import {
  deleteAdminOrder,
  resendWhatsAppConfirmation,
  updateAdminOrderPhone,
  updateAdminOrderStatus,
} from "../../api/adminOrders";
import { updateCustomerPhone } from "../../api/customers";
import { iconProps } from "../../lib/icons";
import { getOrderNumber } from "../../lib/order";
import { getPhoneError } from "../../lib/phone";
import { getResendOutcome } from "../../lib/whatsappConfirmation";
import { getRowId } from "../lib/entityId";
import { AdminField, AdminInput } from "./AdminFormFields";
import ConfirmDialog from "./ConfirmDialog";

const describe = (order) =>
  getOrderNumber(order) || `${order.customer?.name || "this customer"}'s order`;

const DIALOGS = {
  cancel: (order) => ({
    title: `Cancel ${describe(order)}?`,
    message: `${getOrderNumber(order) ? `Number ${getOrderNumber(order)} becomes free and goes to a later order. ` : ""}The order leaves your sales totals. The customer gets no automatic message, and any refund must be paid by you.`,
    confirmLabel: "Yes, Cancel Order",
    loadingLabel: "Cancelling…",
    cancelLabel: "Keep Order",
  }),
  delete: (order) => ({
    title: `Delete ${describe(order)}?`,
    message: `This removes the order completely and can't be undone. ${getOrderNumber(order) ? `Number ${getOrderNumber(order)} goes to a later order. ` : ""}To keep a record, cancel it instead.`,
    confirmLabel: "Yes, Delete",
    loadingLabel: "Deleting…",
    cancelLabel: "Keep Order",
  }),
  resend: (order) => ({
    tone: "primary",
    title: "Send WhatsApp message again?",
    message: `The confirmation for ${describe(order)} will go to ${order.customer?.name || "the customer"} on ${order.customer?.contactNumber || "their number"}. If the number is wrong, change it first.`,
    confirmLabel: "Send",
    loadingLabel: "Sending…",
  }),
  duplicate: () => ({
    title: "Customer may already have this message",
    message:
      "The last attempt timed out, so the customer might have received the confirmation already. Sending again could give them a duplicate.",
    confirmLabel: "Send Anyway",
    loadingLabel: "Sending…",
  }),
  phone: (order) => ({
    tone: "primary",
    title: "Change phone number",
    message: `For ${describe(order)}. The WhatsApp message is not sent again by itself. Use Resend WhatsApp after saving.`,
    confirmLabel: "Save Number",
    loadingLabel: "Saving…",
  }),
  "customer-phone": (customer) => ({
    tone: "primary",
    title: `Change ${customer.name || "customer"}'s number`,
    message: "The new number is used on all of this customer's orders.",
    confirmLabel: "Save Number",
    loadingLabel: "Saving…",
  }),
};

function ActionDialog({ action, onClose, onSuccess }) {
  const token = useSelector((state) => state.auth.token);
  const { type, order } = action;
  const forCustomer = type === "customer-phone";
  const changingPhone = type === "phone" || forCustomer;
  const [phones, setPhones] = useState({
    contactNumber: forCustomer
      ? order.phoneDisplay || order.phone || ""
      : order.customer?.contactNumber || "",
    alternateNumber: order.customer?.alternateNumber || "",
  });
  const [asked, setAsked] = useState(type);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialog = DIALOGS[asked](order);

  const run = async () => {
    const id = getRowId(order);
    switch (type) {
      case "cancel":
        return {
          changes: await updateAdminOrderStatus(id, { status: "cancelled" }, token),
          text: "Order cancelled.",
        };
      case "delete":
        await deleteAdminOrder(id, token);
        return { changes: null, text: "Order deleted." };
      case "phone":
        return {
          changes: await updateAdminOrderPhone(id, phones, token),
          text: "Phone number changed.",
        };
      case "customer-phone":
        return {
          changes: await updateCustomerPhone(
            id,
            { contactNumber: phones.contactNumber },
            token,
          ),
          text: "Phone number changed on all their orders.",
        };
      default: {
        const whatsappConfirmation = await resendWhatsAppConfirmation(
          id,
          { confirmPossibleDuplicate: asked === "duplicate" },
          token,
        );
        return {
          changes: { whatsappConfirmation },
          ...getResendOutcome(whatsappConfirmation),
        };
      }
    }
  };

  const handleConfirm = async () => {
    if (changingPhone) {
      const country = forCustomer
        ? order.address?.country
        : order.customer?.country;
      const problem =
        getPhoneError(phones.contactNumber, { country }) ||
        (forCustomer
          ? ""
          : getPhoneError(phones.alternateNumber, { country, required: false }));
      if (problem) {
        setError(problem);
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      onSuccess(await run());
    } catch (failure) {
      setSaving(false);
      if (
        failure.status === 409 &&
        failure.errors?.confirmPossibleDuplicate === "required"
      ) {
        setAsked("duplicate");
        return;
      }
      setError(failure.message || "Something went wrong. Please try again.");
    }
  };

  const phoneField = (field, label) => (
    <AdminField label={label}>
      <AdminInput
        type="tel"
        value={phones[field]}
        onChange={(event) => {
          setPhones((prev) => ({ ...prev, [field]: event.target.value }));
          setError("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !saving) handleConfirm();
        }}
        aria-label={label}
        autoComplete="off"
        autoFocus={field === "contactNumber"}
      />
    </AdminField>
  );

  return (
    <ConfirmDialog
      open
      {...dialog}
      error={error}
      onConfirm={handleConfirm}
      onCancel={() => {
        if (!saving) onClose();
      }}
      loading={saving}
    >
      {changingPhone ? (
        <div className="mt-4 space-y-3">
          {phoneField("contactNumber", "Phone number")}
          {forCustomer ? null : phoneField("alternateNumber", "Alternate number")}
        </div>
      ) : null}
    </ConfirmDialog>
  );
}

/**
 * Asks, runs and reports one order action.
 * `action`: { type, order } or null. `onDone(type, order, changes)` runs after
 * it worked; `changes` is null when the order was deleted.
 */
export default function OrderActionDialogs({ action, onClose, onDone }) {
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const bad = notice?.tone === "red";
  const NoticeIcon = bad ? CircleAlert : CheckCircle2;

  // Portal: drawers are transformed, which would trap a fixed dialog inside.
  return createPortal(
    <>
      {action ? (
        <ActionDialog
          key={`${action.type}-${getRowId(action.order)}`}
          action={action}
          onClose={onClose}
          onSuccess={({ changes, text, tone }) => {
            onClose();
            setNotice({ text, tone });
            onDone(action.type, action.order, changes);
          }}
        />
      ) : null}
      {notice ? (
        <div
          role="status"
          className={`fixed bottom-6 left-1/2 z-[370] flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg px-5 py-3 text-body-sm font-semibold text-white shadow-[var(--shadow-card-hover)] ${
            bad ? "bg-rose-700" : "bg-emerald-700"
          }`}
        >
          <NoticeIcon {...iconProps(18)} className="shrink-0" />
          {notice.text}
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss"
            className="focus-ring rounded-sm p-1"
          >
            <X {...iconProps(14)} />
          </button>
        </div>
      ) : null}
    </>,
    document.body,
  );
}
