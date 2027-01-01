import { MessageCircle } from "lucide-react";
import { useLocation } from "react-router-dom";
import { markUpiProofSent } from "../../api/upiOrders";
import { WHATSAPP_DISPLAY } from "../../lib/checkout";
import { iconProps } from "../../lib/icons";
import { buildProofWhatsAppUrl } from "../../lib/upiPayment";

export default function UpiWhatsAppPanel({ order, onSent }) {
  const { state } = useLocation();
  const handleClick = async () => {
    try {
      onSent(await markUpiProofSent(order.id));
    } catch {
      // WhatsApp still opens, and the team can find the order by its reference.
    }
  };

  return (
    <section className="rounded-2xl border-2 border-olive-700 bg-olive-100 p-5 text-center sm:p-8">
      <h2 className="font-sans text-2xl leading-tight font-bold text-olive-900 sm:text-4xl">
        Send the payment screenshot on WhatsApp
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-body font-medium text-brown-800">
        Your order is confirmed only after we receive it and check the payment.
      </p>
      <a
        href={buildProofWhatsAppUrl(order, state?.customer)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        className="btn btn-primary focus-ring mt-6 w-full max-w-md px-6 py-4 text-base"
      >
        <MessageCircle {...iconProps(20)} />
        Send on WhatsApp
      </a>
      <p className="mt-4 text-body-sm text-brown-700">
        Your order details and payment reference{" "}
        <span className="font-bold text-brown-900">{order.reference}</span> are
        already typed in. Just attach the screenshot and send it to{" "}
        <span className="font-semibold whitespace-nowrap text-brown-900">
          {WHATSAPP_DISPLAY}
        </span>
        .
      </p>
    </section>
  );
}
