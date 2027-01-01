import { Ban, Eye, Phone, Printer, Send, Trash2 } from "lucide-react";
import { useSelector } from "react-redux";
import { ORDER_TOOLS_ENABLED } from "../../lib/demoMode";
import { iconProps } from "../../lib/icons";
import {
  canCancelOrder,
  canDeleteOrder,
  canResendWhatsApp,
} from "../../lib/orderActions";
import { UPI_ENABLED } from "../../lib/upiPayment";
import { getOrderNumber } from "../../lib/order";
import InvoiceButton from "./InvoiceButton";

/**
 * Every button for one order. `onAction(type, order)` gets "view", "label" or a
 * type that OrderActionDialogs handles. `actions` limits which ones show.
 */
export default function OrderActionButtons({
  order,
  onAction,
  actions = ["view", "label", "invoice", "resend", "phone", "cancel", "delete"],
  large = false,
}) {
  const isAdmin = useSelector((state) => state.auth.user?.role === "admin");
  const size = large ? "row-btn-lg" : "";

  const buttons = [
    { type: "view", label: "View", icon: Eye, tone: "row-btn-blue", show: true },
    { type: "label", label: "Label", icon: Printer, tone: "row-btn-violet", show: canCancelOrder(order) },
    { type: "invoice", show: UPI_ENABLED && Boolean(getOrderNumber(order)) },
    {
      type: "resend",
      label: large ? "Resend WhatsApp" : "WhatsApp",
      icon: Send,
      tone: "row-btn-green",
      // The backend only lets admins resend.
      show: canResendWhatsApp(order) && (isAdmin || ORDER_TOOLS_ENABLED),
    },
    { type: "phone", label: "Change Number", icon: Phone, tone: "row-btn-amber", show: ORDER_TOOLS_ENABLED },
    { type: "cancel", label: large ? "Cancel Order" : "Cancel", icon: Ban, tone: "row-btn-orange", show: canCancelOrder(order) },
    { type: "delete", label: "Delete", icon: Trash2, tone: "row-btn-red", show: canDeleteOrder(order) },
  ].filter((button) => button.show && actions.includes(button.type));

  return buttons.map(({ type, label, icon: Icon, tone }) =>
    type === "invoice" ? (
      <InvoiceButton key={type} orders={[order]} compact={!large} />
    ) : (
      <button
        key={type}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onAction(type, order);
        }}
        className={`row-btn ${tone} ${size} focus-ring`}
      >
        <Icon {...iconProps(large ? 16 : 13)} className="shrink-0" />
        {label}
      </button>
    ),
  );
}
