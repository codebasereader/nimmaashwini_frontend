import { buildWhatsAppUrl } from "./checkout";
import { formatOrderMoney } from "./paymentOrder";

/**
 * Checkout uses UPI instead of PhonePe. Only set VITE_UPI_PAYMENTS for the live
 * build once the real UPI ID is saved in the admin; without one nobody can pay.
 */
export const UPI_CHECKOUT_ENABLED =
  import.meta.env.VITE_UPI_PAYMENTS === "true";

/** The placeholder ID the demo starts with; "@example" can't receive money. */
export function isDemoUpiId(upiId) {
  return String(upiId || "").endsWith("@example");
}

export const UPI_STATUS_LABELS = {
  awaiting_payment: "Not sent yet",
  under_review: "To verify",
  confirmed: "Confirmed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export function buildUpiLink({ upiId, upiName, amount, reference }) {
  // Built by hand: some UPI apps reject "%40" in the ID and "+" for spaces.
  return [
    `upi://pay?pa=${upiId}`,
    `pn=${encodeURIComponent(upiName)}`,
    `am=${Number(amount).toFixed(2)}`,
    "cu=INR",
    `tn=${encodeURIComponent(reference)}`,
  ].join("&");
}

/** @param {object} [details] unmasked customer details, when this browser has them */
export function buildProofWhatsAppUrl(order, details) {
  const items = (order.items || []).map(
    (item) =>
      `• ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ""} × ${item.quantity}`,
  );
  const customer = details || order.customer || {};
  return buildWhatsAppUrl(
    [
      "Hello Nimma Ashwini, I have paid for my order by UPI.",
      "",
      `*Payment reference: ${order.reference}*`,
      `Amount: ${formatOrderMoney(order.totalAmount)}`,
      `Name: ${customer.name || ""}`,
      `Phone: ${customer.contactNumber || ""}`,
      `Address: ${[customer.address, customer.landmark, customer.city, customer.state, customer.pincode].filter(Boolean).join(", ")}`,
      "",
      "Items:",
      ...items,
      "",
      "I am attaching my payment screenshot.",
    ].join("\n"),
  );
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1600;

export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");

/** Checks the picture really opens, and returns it as a smaller JPG data URL. */
export async function prepareImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error("Please choose a JPG, PNG or WebP picture.");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("This picture is too large. Please use one under 10 MB.");
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This picture can't be opened. Please choose another one.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  // JPEG has no transparency; without this, clear areas turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.92);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The clipboard API is blocked on plain http, e.g. a phone opening the demo
    // over Wi-Fi.
    const field = document.createElement("textarea");
    field.value = text;
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }
}
