import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { setUnauthorizedHandler } from "./api/client.js";
import store from "./store/index.js";
import { logout } from "./store/slices/authSlice.js";
import { preloadStorefrontProducts } from "./hooks/useStorefrontProducts.js";

setUnauthorizedHandler(() => {
  store.dispatch(logout());
});

// After a new deploy, an open tab may ask for page files that no longer exist.
// Reload once to pick up the new version.
const CHUNK_RELOAD_KEY = "ashwini_chunk_reload_at";
window.addEventListener("vite:preloadError", (event) => {
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) || 0;
    if (Date.now() - last < 30000) return;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

const { pathname } = window.location;
if (!pathname.startsWith("/admin") && pathname !== "/login") {
  preloadStorefrontProducts();
}
if (pathname === "/") {
  new Image().src = "/hersectionbgnew.webp";
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <HelmetProvider>
      <Provider store={store}>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <CartProvider>
              <App />
            </CartProvider>
          </BrowserRouter>
        </MotionConfig>
      </Provider>
    </HelmetProvider>
  </StrictMode>,
);
