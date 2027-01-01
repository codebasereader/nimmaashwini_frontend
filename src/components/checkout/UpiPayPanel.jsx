import { Check, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { fetchPaymentSettings } from "../../api/upiOrders";
import { iconProps } from "../../lib/icons";
import { formatOrderMoney } from "../../lib/paymentOrder";
import { buildUpiLink, copyText, isDemoUpiId } from "../../lib/upiPayment";

const NOTICE =
  "mt-4 rounded-md border border-terracotta-400/40 bg-terracotta-500/10 px-3 py-2 text-body-sm font-medium text-terracotta-600";

function CopyRow({ label, value, copyValue = value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!(await copyText(copyValue))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-cream-300 bg-white px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-xs text-brown-500">{label}</p>
        <p className="text-body font-semibold break-all text-brown-900">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-sm px-2.5 py-2 text-xs font-semibold text-olive-800 hover:bg-olive-100"
      >
        {copied ? <Check {...iconProps(14)} /> : <Copy {...iconProps(14)} />}
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function PaymentDetails({ order, settings }) {
  const { upiId, upiName, qrImage } = settings;

  return (
    <>
      {isDemoUpiId(upiId) ? (
        <p className={NOTICE}>
          Demo only. This UPI ID is not real, so please don&apos;t send money.
        </p>
      ) : null}

      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-xl border border-cream-300 bg-white p-4 text-center">
          {qrImage ? (
            <img
              src={qrImage}
              alt={`UPI scanner to pay ${upiName}`}
              className="w-72 max-w-full object-contain"
            />
          ) : (
            <QRCodeSVG
              value={buildUpiLink({
                upiId,
                upiName,
                amount: order.totalAmount,
                reference: order.reference,
              })}
              size={216}
              level="M"
              marginSize={2}
              title={`UPI scanner to pay ${upiName}`}
            />
          )}
          <p className="mt-2 text-xs text-brown-500">
            Scan with any UPI app
          </p>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          <CopyRow label="UPI ID" value={upiId} />
          <CopyRow
            label="Amount to pay"
            value={formatOrderMoney(order.totalAmount)}
            copyValue={String(order.totalAmount)}
          />
          {qrImage ? (
            <ol className="list-decimal space-y-1 rounded-lg bg-emerald-50 py-3 pr-4 pl-8 text-body-sm text-brown-900">
              <li>Scan this picture with your UPI app.</li>
              <li>
                Type the amount{" "}
                <strong>{formatOrderMoney(order.totalAmount)}</strong> exactly.
              </li>
              <li>Pay, then take a screenshot.</li>
              <li className="sm:hidden">
                Paying on this phone? Copy the UPI ID into your UPI app, or save
                this picture and choose it in the app&apos;s scanner.
              </li>
            </ol>
          ) : null}
          <p className="text-body-sm text-brown-600">
            Check that the app shows the name{" "}
            <span className="font-semibold text-brown-900">{upiName}</span> and
            the full amount before you pay.
          </p>
        </div>
      </div>
    </>
  );
}

export default function UpiPayPanel({ order }) {
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchPaymentSettings({ signal: controller.signal })
      .then(setSettings)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="product-info-panel p-5 sm:p-7">
      <h2 className="font-display text-xl font-semibold text-brown-900">
        Pay {formatOrderMoney(order.totalAmount)} by UPI
      </h2>
      {settings ? (
        <PaymentDetails order={order} settings={settings} />
      ) : (
        <p className={failed ? NOTICE : "mt-4 text-body-sm text-brown-500"}>
          {failed
            ? "The payment details couldn't load. Please refresh this page."
            : "Loading payment details…"}
        </p>
      )}
    </section>
  );
}
