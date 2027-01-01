/** Last 10 digits, so "+91 98765 43210" and "09876543210" are the same customer. */
export function phoneKey(value) {
  return String(value || "").replace(/\D/g, "").slice(-10);
}

/** @returns {string} the error to show, or "" when the number is fine */
export function getPhoneError(value, { required = true, country = "India" } = {}) {
  const text = String(value || "").trim();
  if (!text) return required ? "Enter a phone number." : "";
  if (!/^\+?[\d\s-]+$/.test(text)) return "Use digits only.";
  const digits = text.replace(/\D/g, "");
  if (country && country !== "India") {
    return digits.length >= 8 && digits.length <= 15
      ? ""
      : "Enter a valid phone number.";
  }
  return /^(?:91|0)?[6-9]\d{9}$/.test(digits)
    ? ""
    : "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
}
