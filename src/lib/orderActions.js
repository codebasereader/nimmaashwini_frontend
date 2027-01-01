import { isCancelledOrder, isPaidOrder } from "./order";

export function isManualOrder(order) {
  return Boolean(order?.manual_entry ?? order?.manualEntry);
}

export function canCancelOrder(order) {
  return isPaidOrder(order) && !isCancelledOrder(order);
}

export function canDeleteOrder(order) {
  return isManualOrder(order);
}

export function canResendWhatsApp(order) {
  return isPaidOrder(order) && !isCancelledOrder(order);
}
