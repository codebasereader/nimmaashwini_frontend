import { Check, Copy, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { iconProps } from "../../lib/icons";
import { formatOrderMoney } from "../../lib/paymentOrder";
import {
  buildUpiLink,
  copyText,
  UPI_ID,
  UPI_IS_DEMO,
  UPI_NAME,
  UPI_PHONE,
} from "../../lib/upiPayment";

function CopyRow({ label, value, copyValue = value }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!(await copyText(copyValue))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-cream-300 bg-white px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-xs text-brown-500">{label}</p>
        <p className="text-body-sm font-semibold break-all text-brown-900">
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

export default function UpiPayPanel({ order }) {
  const upiLink = buildUpiLink({
    amount: order.totalAmount,
    reference: order.reference,
  });

  return (
    <section className="product-info-panel p-5 sm:p-7">
      <p className="section-label mb-2 text-olive-700">Step 1</p>
      <h2 className="font-display text-xl font-semibold text-brown-900">
        Pay {formatOrderMoney(order.totalAmount)} by UPI
      </h2>

      {UPI_IS_DEMO ? (
        <p className="mt-4 rounded-md border border-terracotta-400/40 bg-terracotta-500/10 px-3 py-2 text-body-sm font-medium text-terracotta-600">
          Demo only. This UPI ID is not real, so please don&apos;t send money.
        </p>
      ) : null}

      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="shrink-0 rounded-xl border border-cream-300 bg-white p-4 text-center">
          <QRCodeSVG
            value={upiLink}
            size={176}
            level="M"
            marginSize={2}
            title={`UPI QR code to pay ${UPI_NAME}`}
          />
          <p className="mt-2 text-xs text-brown-500">Scan with any UPI app</p>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          <CopyRow label="UPI ID" value={UPI_ID} />
          {UPI_PHONE ? (
            <CopyRow
              label="UPI number"
              value={UPI_PHONE}
              copyValue={UPI_PHONE.replace(/\s/g, "")}
            />
          ) : null}
          <CopyRow
            label="Amount"
            value={formatOrderMoney(order.totalAmount)}
            copyValue={String(order.totalAmount)}
          />
          <p className="text-body-sm text-brown-600">
            Check that the app shows the name{" "}
            <span className="font-semibold text-brown-900">{UPI_NAME}</span>{" "}
            before you pay.
          </p>
        </div>
      </div>

      <a
        href={upiLink}
        className="btn btn-primary focus-ring mt-5 w-full px-6 py-3.5 lg:hidden"
      >
        <Smartphone {...iconProps(16)} />
        Open UPI App
      </a>
    </section>
  );
}
