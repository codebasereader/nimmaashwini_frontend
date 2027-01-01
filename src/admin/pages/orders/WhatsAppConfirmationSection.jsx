import { FileText } from "lucide-react";
import { iconProps } from "../../../lib/icons";
import {
  getWhatsAppBadge,
  getWhatsAppErrorText,
} from "../../../lib/whatsappConfirmation";

const BADGE_STYLES = {
  green: "bg-emerald-100 text-emerald-800",
  red: "bg-rose-100 text-rose-800",
  grey: "bg-cream-300 text-brown-600",
};

function formatDateTime(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getHistory(confirmation) {
  const { to, sentAt, resendCount, autoResendCount, lastResendAt, lastResendBy } =
    confirmation;
  const lines = [];

  if (to) lines.push(`To ${to}`);
  if (sentAt) lines.push(`Sent at ${formatDateTime(sentAt)}`);
  if (resendCount > 0) {
    const times = resendCount === 1 ? "once" : `${resendCount} times`;
    const auto = autoResendCount > 0 ? ` (${autoResendCount} automatic)` : "";
    lines.push(`Resent ${times}${auto}`);
  }
  if (lastResendAt) {
    const by = lastResendBy === "auto-12h" ? "the automatic job" : lastResendBy;
    lines.push(
      `Last resent at ${formatDateTime(lastResendAt)}${by ? ` by ${by}` : ""}`,
    );
  }
  return lines;
}

/** Shows what was sent. The Resend button is in OrderActionButtons. */
export default function WhatsAppConfirmationSection({ order }) {
  const confirmation = order?.whatsappConfirmation;
  if (!confirmation) return null;

  const badge = getWhatsAppBadge(confirmation.status);
  const errorText = ["FAILED", "SKIPPED"].includes(confirmation.status)
    ? getWhatsAppErrorText(confirmation.lastError)
    : null;

  return (
    <section className="space-y-3 border-t border-cream-300 pt-5">
      <h3 className="text-caption font-semibold tracking-[0.14em] text-olive-800 uppercase">
        WhatsApp confirmation
      </h3>
      <span
        className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.62rem] font-semibold tracking-wider uppercase ${BADGE_STYLES[badge.tone]}`}
      >
        {badge.label}
      </span>
      {errorText && <p className="text-body-sm text-brown-800">{errorText}</p>}
      {getHistory(confirmation).map((line) => (
        <p key={line} className="text-body-sm text-brown-500">
          {line}
        </p>
      ))}
      {confirmation.message ? (
        <p className="rounded-lg bg-emerald-50 px-4 py-3 text-body-sm break-words whitespace-pre-line text-brown-900">
          {confirmation.message}
        </p>
      ) : null}
      {confirmation.attachment ? (
        <p className="flex items-center gap-2 text-body-sm text-brown-700">
          <FileText {...iconProps(16)} className="text-olive-700" />
          Attached: {confirmation.attachment}
        </p>
      ) : null}
    </section>
  );
}
