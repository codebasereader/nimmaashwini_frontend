import { ORDER_TOOLS_ENABLED } from "./demoMode";
import { isCancelledOrder, isPaidOrder } from "./order";

export function isManualOrder(order) {
  return Boolean(order?.manual_entry ?? order?.manualEntry);
}

export function canCancelOrder(order) {
  return isPaidOrder(order) && !isCancelledOrder(order);
}

export function canDeleteOrder(order) {
  return ORDER_TOOLS_ENABLED && isManualOrder(order);
}

export function canResendWhatsApp(order) {
  return ORDER_TOOLS_ENABLED
    ? isPaidOrder(order) && !isCancelledOrder(order)
    : Boolean(order?.whatsappConfirmation?.canResend);
}
