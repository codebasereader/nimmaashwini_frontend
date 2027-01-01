import { AlertCircle, CheckCircle2, Clock, Leaf } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { retryOrderPayment } from "../api/orders";
import OrderConfirmationDetails from "../components/checkout/OrderConfirmationDetails";
import Seo from "../components/Seo";
import { useCart } from "../context/CartContext";
import { usePaymentResult } from "../hooks/usePaymentResult";
import { claimCartClearForOrder } from "../lib/cartStorage";
import { buildWhatsAppUrl, WHATSAPP_DISPLAY } from "../lib/checkout";
import { iconProps } from "../lib/icons";
import { getOrderNumber } from "../lib/order";
import { getMerchantOrderIdFromSearchParams } from "../lib/paymentOrder";

const DEFAULT_RETRY_WAIT_SECONDS = 5;

const PRIMARY_LINK = "btn btn-primary focus-ring px-8 py-3.5";
const SECONDARY_LINK =
  "btn focus-ring border border-cream-300 bg-white px-6 py-3.5 text-brown-800 hover:border-olive-500 hover:text-olive-800";

function getContent(view, { order, onFailureRoute }) {
  switch (view) {
    case "success":
      return {
        icon: CheckCircle2,
        tone: "olive",
        label: "Order Confirmed",
        title: "Payment Successful",
        text: "Thank you for your order. We have received your payment and will contact you on your registered number to arrange delivery.",
      };
    case "failed":
      return String(order?.paymentStatus).toUpperCase() === "EXPIRED"
        ? {
            icon: AlertCircle,
            tone: "terracotta",
            label: "Payment",
            title: "Payment Session Expired",
            text: "The payment was not completed in time. Your cart is still saved, so you can try again.",
          }
        : {
            icon: AlertCircle,
            tone: "terracotta",
            label: "Payment",
            title: "Payment Failed",
            text: "Your payment was not completed. Your cart is still saved, so you can try again or contact us for help.",
          };
    case "timeout":
      return {
        icon: Clock,
        tone: "gold",
        label: "Payment",
        title: "Still Confirming Your Payment",
        text: "We're still confirming your payment with PhonePe. If money was debited, your order will be confirmed automatically and you'll get a WhatsApp message. Please don't pay again.",
      };
    case "notfound":
      return {
        icon: AlertCircle,
        tone: "terracotta",
        label: "Payment",
        title: "We Couldn't Find This Order",
        text: "If money was debited, please contact us with your PhonePe transaction details and we'll help you right away.",
      };
    case "loading":
      return {
        icon: Clock,
        tone: "gold",
        label: "Payment",
        title: onFailureRoute
          ? "Checking Your Payment…"
          : "Confirming Your Payment…",
        text: "Please wait a moment and keep this page open.",
      };
    default:
      return {
        icon: Clock,
        tone: "gold",
        label: "Payment",
        title: "Confirming Your Payment…",
        text: "This usually takes a few seconds. Please keep this page open and don't pay again.",
      };
  }
}

const TONES = {
  olive: { badge: "bg-olive-100 text-olive-800", label: "text-olive-700" },
  gold: { badge: "bg-gold-100 text-olive-800", label: "text-olive-700" },
  terracotta: {
    badge: "bg-terracotta-500/15 text-terracotta-600",
    label: "text-terracotta-600",
  },
};

export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const merchantOrderId = getMerchantOrderIdFromSearchParams(params);
  const { clearCart } = useCart();
  const { view, order, refresh } = usePaymentResult(merchantOrderId);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [retryBlocked, setRetryBlocked] = useState(false);
  const retryLock = useRef(false);

  useEffect(() => {
    if (view === "success" && claimCartClearForOrder(merchantOrderId)) {
      clearCart();
    }
  }, [view, merchantOrderId, clearCart]);

  const handleTryAgain = async () => {
    // A ref, because a fast double tap can beat the disabled state.
    if (retryLock.current) return;
    retryLock.current = true;
    setRetrying(true);
    setRetryError("");

    try {
      const data = await retryOrderPayment({ merchantOrderId });
      if (!data?.checkoutPageUrl) {
        throw new Error("Payment could not be restarted. Please try again.");
      }
      window.location.assign(data.checkoutPageUrl);
      return;
    } catch (error) {
      setRetryError(
        error.message || "Unable to restart payment. Please try again.",
      );
      if (error.status === 409) {
        // Either already paid or closed; the backend's status decides which.
        setRetryBlocked(true);
        refresh();
      } else if (error.status === 422) {
        setRetryBlocked(true);
      } else if (error.status === 429 || error.status === 503) {
        const seconds = error.retryAfter || DEFAULT_RETRY_WAIT_SECONDS;
        await new Promise((resolve) => {
          window.setTimeout(resolve, seconds * 1000);
        });
      }
    }
    retryLock.current = false;
    setRetrying(false);
  };

  const content = getContent(view, {
    order,
    onFailureRoute: pathname === "/payment-failure",
  });
  const tone = TONES[content.tone];
  const Icon = content.icon;
  const checking = view === "loading" || view === "pending";
  const orderNumber = getOrderNumber(order);
  const reference = orderNumber || merchantOrderId;
  const supportUrl = buildWhatsAppUrl(
    reference
      ? `Hello Nimma Ashwini, I need help with my payment. ${
          orderNumber ? "Order number" : "Payment reference"
        }: ${reference}`
      : "Hello Nimma Ashwini, I need help with a payment on checkout.",
  );

  return (
    <div className="pb-16 sm:pb-20">
      <Seo title={content.title} noindex />
      <section className="product-hero-bg section-padding">
        <div className="container-ashwini">
          <div className="mx-auto max-w-3xl">
            <div
              className="product-info-panel p-6 text-center sm:p-10"
              role="status"
              aria-live="polite"
            >
              <span
                className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${tone.badge} ${
                  checking ? "motion-safe:animate-pulse" : ""
                }`}
              >
                <Icon {...iconProps(28)} />
              </span>
              <p className={`section-label mb-3 ${tone.label}`}>
                {content.label}
              </p>
              <h1 className="font-display text-display-sm text-brown-900 sm:text-display-md">
                {content.title}
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-body-sm leading-relaxed text-brown-600 sm:text-body">
                {content.text}
              </p>

              {reference ? (
                <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-cream-300 bg-cream-50 px-4 py-2 text-body-sm text-brown-700">
                  <Leaf {...iconProps(14)} className="text-olive-700" />
                  {orderNumber ? "Order number:" : "Payment reference:"}{" "}
                  <span className="font-semibold break-all text-brown-900">
                    {reference}
                  </span>
                </p>
              ) : null}

              {view === "failed" && retryError ? (
                <p className="mt-5 rounded-md border border-terracotta-400/40 bg-terracotta-500/10 px-3 py-2 text-body-sm text-terracotta-700">
                  {retryError}
                </p>
              ) : null}
            </div>

            {view === "success" && order ? (
              <OrderConfirmationDetails
                order={order}
                merchantOrderId={merchantOrderId}
              />
            ) : null}

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {view === "failed" && !retryBlocked ? (
                <button
                  type="button"
                  onClick={handleTryAgain}
                  disabled={retrying}
                  className={`${PRIMARY_LINK} disabled:opacity-60`}
                >
                  {retrying ? "Please wait…" : "Try Again"}
                </button>
              ) : null}
              {view === "success" ? (
                <Link to="/#products" className={PRIMARY_LINK}>
                  Continue Shopping
                </Link>
              ) : null}
              {view === "failed" || view === "notfound" ? (
                <Link to="/cart" className={SECONDARY_LINK}>
                  Back to Cart
                </Link>
              ) : null}
              {view === "success" || view === "timeout" ? (
                <Link to="/" className={SECONDARY_LINK}>
                  Back to Home
                </Link>
              ) : null}
            </div>

            {view !== "success" && view !== "loading" ? (
              <p className="mt-6 text-center">
                <a
                  href={supportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-body-sm font-medium text-olive-800 hover:text-olive-900"
                >
                  Contact us on WhatsApp ({WHATSAPP_DISPLAY})
                </a>
              </p>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
