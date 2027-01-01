const BADGES = {
  DEMO: { label: "Demo, not really sent", tone: "grey" },
  QUEUED: { label: "Sending…", tone: "grey" },
  SENDING: { label: "Sending…", tone: "grey" },
  SENT: { label: "Sent", tone: "green" },
  DELIVERED: { label: "Delivered", tone: "green" },
  READ: { label: "Read by customer", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  SKIPPED: { label: "Not sent", tone: "grey" },
};

const ERROR_TEXT = {
  invalid_phone:
    "Customer phone number is invalid. Fix the number before resending.",
  send_interrupted_outcome_unknown:
    "Sending was interrupted. The customer may or may not have received it.",
  order_cancelled: "Order was cancelled, so no confirmation was sent.",
  manual_order: "Confirmations are off for manual orders.",
};

export function getWhatsAppBadge(status) {
  return BADGES[status] || { label: status || "—", tone: "grey" };
}

export function getWhatsAppErrorText(lastError) {
  if (!lastError) return null;
  if (lastError.startsWith("MSG91 request failed:")) {
    return "WhatsApp provider did not respond in time. The customer may or may not have received it.";
  }
  return ERROR_TEXT[lastError] || lastError;
}

/** A 200 from the resend endpoint doesn't mean the message went out. */
export function getResendOutcome(confirmation) {
  const status = confirmation?.status;
  const reason = getWhatsAppErrorText(confirmation?.lastError);

  if (status === "DEMO") {
    return { tone: "green", text: "Demo: the message would be sent again now." };
  }

  if (status === "SENT" || status === "DELIVERED" || status === "READ") {
    return { tone: "green", text: "WhatsApp message sent again." };
  }
  if (status === "QUEUED" || status === "SENDING") {
    return {
      tone: "grey",
      text: "Provider busy. It will retry automatically in a few minutes.",
    };
  }
  if (status === "SKIPPED") {
    return {
      tone: "grey",
      text:
        confirmation.lastError === "order_cancelled"
          ? "Order is cancelled. No message sent."
          : `No message sent. ${reason || ""}`.trim(),
    };
  }
  return {
    tone: "red",
    text: reason ? `Resend failed: ${reason}` : "Resend failed",
  };
}
