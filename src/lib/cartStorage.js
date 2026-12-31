const CART_STORAGE_KEY = "ashwini_cart";

export function loadCartItems() {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCartItems(items) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota / private-mode errors.
  }
}

export function clearCartStorage() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CART_STORAGE_KEY);
}

const CLEARED_ORDER_KEY = "ashwini_cart_cleared_order";

/**
 * True only the first time an order is seen as paid, so reopening an old
 * confirmation link does not empty a newer cart.
 */
export function claimCartClearForOrder(orderId) {
  try {
    if (window.localStorage.getItem(CLEARED_ORDER_KEY) === orderId) return false;
    window.localStorage.setItem(CLEARED_ORDER_KEY, orderId);
  } catch {
    // Storage blocked: clearing a paid cart is the safer default.
  }
  return true;
}

export function createCartLineId(productId, variantId) {
  return `${productId}:${variantId}`;
}
