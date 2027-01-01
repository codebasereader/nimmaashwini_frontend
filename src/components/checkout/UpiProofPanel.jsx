import { ImageUp, MessageCircle } from "lucide-react";
import { useRef, useState } from "react";
import { submitUpiProof } from "../../api/upiOrders";
import { WHATSAPP_DISPLAY } from "../../lib/checkout";
import { iconProps } from "../../lib/icons";
import {
  buildProofWhatsAppUrl,
  prepareScreenshot,
  SCREENSHOT_ACCEPT,
} from "../../lib/upiPayment";

export default function UpiProofPanel({ order, step, onSubmitted }) {
  const [screenshot, setScreenshot] = useState("");
  const [utr, setUtr] = useState(order.utr || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const submitLock = useRef(false);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    // Lets the same file be picked again after an error.
    event.target.value = "";
    if (!file) return;
    setError("");
    setBusy("reading");
    try {
      setScreenshot(await prepareScreenshot(file));
    } catch (fileError) {
      setScreenshot("");
      setError(fileError.message);
    }
    setBusy("");
  };

  const submit = async (payload) => {
    // A ref, because a fast double tap can beat the disabled state.
    if (submitLock.current) return;
    submitLock.current = true;
    setError("");
    setBusy("sending");
    try {
      onSubmitted(await submitUpiProof(order.id, payload));
    } catch (submitError) {
      setError(submitError.message || "Could not send. Please try again.");
      setBusy("");
    }
    submitLock.current = false;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!screenshot) {
      setError("Please choose your payment screenshot first.");
      return;
    }
    if (utr && utr.length !== 12) {
      setError("The UPI transaction ID must have 12 digits, or leave it empty.");
      return;
    }
    submit({ method: "upload", screenshot, utr: utr || undefined });
  };

  return (
    <section className="product-info-panel p-5 sm:p-7">
      {step ? (
        <p className="section-label mb-2 text-olive-700">{step}</p>
      ) : null}
      <h2 className="font-display text-xl font-semibold text-brown-900">
        Send your payment screenshot
      </h2>
      <p className="mt-2 text-body-sm text-brown-600">
        We confirm your order after checking the payment.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-cream-400 bg-white px-4 py-6 text-center transition-colors focus-within:border-olive-600 hover:border-olive-500">
          {screenshot ? (
            <img
              src={screenshot}
              alt="Your payment screenshot"
              className="max-h-64 rounded-md border border-cream-300 object-contain"
            />
          ) : (
            <ImageUp {...iconProps(28)} className="text-olive-700" />
          )}
          <span className="text-body-sm font-semibold text-olive-800">
            {busy === "reading"
              ? "Opening picture…"
              : screenshot
                ? "Choose a different screenshot"
                : "Choose screenshot"}
          </span>
          {screenshot ? null : (
            <span className="text-xs text-brown-500">
              JPG, PNG or WebP, up to 10 MB
            </span>
          )}
          <input
            type="file"
            accept={SCREENSHOT_ACCEPT}
            onChange={handleFile}
            className="sr-only"
          />
        </label>

        <div className="space-y-1.5">
          <label
            htmlFor="upi-utr"
            className="block text-caption font-semibold tracking-[0.14em] text-olive-800 uppercase"
          >
            UPI transaction ID (optional)
          </label>
          <input
            id="upi-utr"
            value={utr}
            onChange={(event) =>
              setUtr(event.target.value.replace(/\D/g, "").slice(0, 12))
            }
            inputMode="numeric"
            autoComplete="off"
            placeholder="12-digit number in your UPI app"
            className="focus-ring w-full rounded-md border border-cream-300 bg-white px-3.5 py-2.5 text-body-sm text-brown-900 placeholder:text-brown-400 focus:border-olive-500"
          />
          <p className="text-xs text-brown-500">
            Also called UTR or UPI Ref No. It helps us find your payment faster.
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-terracotta-400/40 bg-terracotta-500/10 px-3 py-2 text-body-sm text-terracotta-600"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={Boolean(busy)}
          className="btn btn-primary focus-ring w-full px-6 py-3.5 disabled:opacity-60"
        >
          {busy === "sending" ? "Sending…" : "Submit Screenshot"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-brown-500">
        <span className="h-px flex-1 bg-cream-300" />
        or
        <span className="h-px flex-1 bg-cream-300" />
      </div>

      <a
        href={buildProofWhatsAppUrl(order)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => submit({ method: "whatsapp", utr: utr.length === 12 ? utr : undefined })}
        className="btn focus-ring w-full border border-cream-300 bg-white px-6 py-3.5 text-brown-800 hover:border-olive-500 hover:text-olive-800"
      >
        <MessageCircle {...iconProps(16)} />
        Send on WhatsApp
      </a>
      <p className="mt-2 text-center text-xs text-brown-500">
        Opens a chat with {WHATSAPP_DISPLAY}. Attach the screenshot there and
        send it.
      </p>
    </section>
  );
}
