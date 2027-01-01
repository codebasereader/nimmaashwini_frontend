import { buildWhatsAppUrl } from "./checkout";
import { formatOrderMoney } from "./paymentOrder";

/**
 * Pay-by-UPI demo in place of PhonePe. The DEV check means no production build
 * can switch it on, because its backend doesn't exist yet.
 */
export const UPI_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_UPI_PAYMENTS === "true";

export const UPI_ID = import.meta.env.VITE_UPI_ID || "demo-only@example";
export const UPI_NAME = import.meta.env.VITE_UPI_NAME || "Nimma Ashwini";
export const UPI_PHONE = import.meta.env.VITE_UPI_PHONE || "";
export const UPI_IS_DEMO = UPI_ID.endsWith("@example");

export const UPI_STATUS_LABELS = {
  awaiting_payment: "No screenshot",
  under_review: "To verify",
  confirmed: "Confirmed",
  rejected: "Rejected",
};

export function buildUpiLink({ amount, reference }) {
  // Built by hand: some UPI apps reject "%40" in the ID and "+" for spaces.
  return [
    `upi://pay?pa=${UPI_ID}`,
    `pn=${encodeURIComponent(UPI_NAME)}`,
    `am=${Number(amount).toFixed(2)}`,
    "cu=INR",
    `tn=${encodeURIComponent(reference)}`,
  ].join("&");
}

export function buildProofWhatsAppUrl(order) {
  const items = (order.items || []).map(
    (item) =>
      `• ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ""} × ${item.quantity}`,
  );
  return buildWhatsAppUrl(
    [
      "Hello Nimma Ashwini, I have paid for my order by UPI.",
      "",
      `Payment reference: ${order.reference}`,
      `Name: ${order.customer?.name || ""}`,
      `Amount: ${formatOrderMoney(order.totalAmount)}`,
      ...items,
      "",
      "I am attaching my payment screenshot.",
    ].join("\n"),
  );
}

const SCREENSHOT_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 2000;

export const SCREENSHOT_ACCEPT = SCREENSHOT_TYPES.join(",");

/** Checks the picture really opens, and shrinks it so it uploads fast on mobile data. */
export async function prepareScreenshot(file) {
  if (!SCREENSHOT_TYPES.includes(file.type)) {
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
  return canvas.toDataURL("image/jpeg", 0.85);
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
