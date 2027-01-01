import { AlertCircle, CheckCircle2, Clock, Leaf } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import OrderConfirmationDetails from "../components/checkout/OrderConfirmationDetails";
import UpiPayPanel from "../components/checkout/UpiPayPanel";
import UpiWhatsAppPanel from "../components/checkout/UpiWhatsAppPanel";
import Seo from "../components/Seo";
import { useCart } from "../context/CartContext";
import { useUpiOrder } from "../hooks/useUpiOrder";
import { claimCartClearForOrder } from "../lib/cartStorage";
import { iconProps } from "../lib/icons";

const SECONDARY_BUTTON =
  "btn focus-ring border border-cream-300 bg-white px-6 py-3.5 text-brown-800 hover:border-olive-500 hover:text-olive-800";

function getContent(order, error) {
  if (error) {
    return error.status === 404
      ? {
          icon: AlertCircle,
          badge: "bg-terracotta-500/15 text-terracotta-600",
          title: "We Couldn't Find This Order",
          text: "If you have already paid, please contact us on WhatsApp with your payment details.",
        }
      : {
          icon: AlertCircle,
          badge: "bg-terracotta-500/15 text-terracotta-600",
          title: "We Couldn't Load Your Order",
          text: "Please check your internet connection and refresh this page.",
        };
  }
  switch (order?.status) {
    case "under_review":
      return {
        icon: Clock,
        badge: "bg-gold-100 text-olive-800",
        title: "Payment Under Review",
        text: "We'll confirm your order after checking the payment, and message you on WhatsApp. If you haven't sent the screenshot yet, please send it now.",
      };
    case "confirmed":
      return {
        icon: CheckCircle2,
        badge: "bg-olive-100 text-olive-800",
        title: "Order Confirmed",
        text: "Thank you for your order. We have received your payment and will contact you on your registered number to arrange delivery.",
      };
    case "cancelled":
      return {
        icon: AlertCircle,
        badge: "bg-terracotta-500/15 text-terracotta-600",
        title: "Order Cancelled",
        text: "This order was cancelled. If you have any questions, please contact us on WhatsApp.",
      };
    case "rejected":
      return {
        icon: AlertCircle,
        badge: "bg-terracotta-500/15 text-terracotta-600",
        title: "We Couldn't Verify Your Payment",
        text: `${order.rejectionReason.replace(/[.\s]+$/, "")}. If you have already paid, please don't pay again. Send a clear screenshot on WhatsApp.`,
      };
    case "awaiting_payment":
      return {
        title: "Complete Your Payment",
        text: "Pay by UPI, then send us the payment screenshot on WhatsApp.",
      };
    default:
      return {
        icon: Clock,
        badge: "bg-gold-100 text-olive-800",
        title: "Loading Your Order…",
        text: "Please wait a moment.",
      };
  }
}

export default function UpiPaymentPage() {
  const { orderId } = useParams();
  const { clearCart } = useCart();
  const { order, error, setOrder } = useUpiOrder(orderId);

  const handleSubmitted = (next) => {
    setOrder(next);
    window.scrollTo({ top: 0 });
    if (claimCartClearForOrder(next.id)) clearCart();
  };

  const content = getContent(order, error);
  const Icon = content.icon;
  const status = order?.status;
  const showPay = status === "awaiting_payment";
  const showWhatsApp =
    showPay || status === "rejected" || status === "under_review";

  return (
    <div className="pb-16 sm:pb-20">
      <Seo title={content.title} noindex />
      <section className="product-hero-bg section-padding">
        <div className="container-ashwini">
          <div className="mx-auto max-w-3xl space-y-5 sm:space-y-6">
            <div
              className={showPay ? "text-center" : "product-info-panel p-6 text-center sm:p-10"}
              role="status"
              aria-live="polite"
            >
              {Icon ? (
                <span
                  className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${content.badge}`}
                >
                  <Icon {...iconProps(28)} />
                </span>
              ) : null}
              <h1 className="font-display text-display-sm text-brown-900 sm:text-display-md">
                {content.title}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-body-sm leading-relaxed text-brown-600 sm:text-body">
                {content.text}
              </p>
              {order ? (
                <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-cream-300 bg-cream-50 px-4 py-2 text-body-sm text-brown-700">
                  <Leaf {...iconProps(14)} className="text-olive-700" />
                  {order.orderNumber ? "Order number:" : "Payment reference:"}{" "}
                  <span className="font-semibold text-brown-900">
                    {order.orderNumber || order.reference}
                  </span>
                </p>
              ) : null}
            </div>

            {showPay ? <UpiPayPanel order={order} /> : null}
            {showWhatsApp ? (
              <UpiWhatsAppPanel order={order} onSent={handleSubmitted} />
            ) : null}
            {status === "confirmed" ? (
              <OrderConfirmationDetails
                order={order}
                merchantOrderId={order.reference}
              />
            ) : null}

            {showPay || (!order && !error) ? null : (
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/" className={SECONDARY_BUTTON}>
                  Back to Home
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
