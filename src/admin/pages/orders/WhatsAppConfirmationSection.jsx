import { useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { LoaderCircle, Send } from "lucide-react";
import {
  refreshAdminOrder,
  resendOrderWhatsApp,
} from "../../../store/slices/adminOrdersSlice";
import { getEntityId } from "../../../store/slices/crudHelpers";
import { iconProps } from "../../../lib/icons";
import {
  getResendOutcome,
  getWhatsAppBadge,
  getWhatsAppErrorText,
} from "../../../lib/whatsappConfirmation";
import ConfirmDialog from "../../components/ConfirmDialog";

const BADGE_STYLES = {
  green: "bg-olive-100 text-olive-800",
  red: "bg-terracotta-500/15 text-terracotta-600",
  grey: "bg-cream-300 text-brown-600",
};

const NOTICE_STYLES = {
  green: "border-olive-800/20 bg-olive-100 text-olive-800",
  red: "border-terracotta-400/40 bg-terracotta-500/10 text-terracotta-600",
  grey: "border-cream-300 bg-cream-200 text-brown-700",
};

function formatDateTime(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getHistory(confirmation) {
  const { sentAt, resendCount, autoResendCount, lastResendAt, lastResendBy } =
    confirmation;
  const lines = [];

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

/** Render with key={order id} so messages don't carry over between orders. */
export default function WhatsAppConfirmationSection({ order, readOnly = false }) {
  const dispatch = useDispatch();
  const isAdmin = useSelector((state) => state.auth.user?.role === "admin");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState(null);

  const confirmation = order?.whatsappConfirmation;
  if (!confirmation && !notice) return null;

  const orderId = getEntityId(order);
  const canResend = !readOnly && isAdmin && Boolean(confirmation?.canResend);
  const badge = confirmation && getWhatsAppBadge(confirmation.status);
  const errorText =
    confirmation && ["FAILED", "SKIPPED"].includes(confirmation.status)
      ? getWhatsAppErrorText(confirmation.lastError)
      : null;

  const resend = async (confirmPossibleDuplicate) => {
    setSending(true);
    setNotice(null);
    const action = await dispatch(
      resendOrderWhatsApp({ id: orderId, confirmPossibleDuplicate }),
    );
    setSending(false);
    setConfirming(false);

    if (resendOrderWhatsApp.fulfilled.match(action)) {
      setNotice(getResendOutcome(action.payload));
      return;
    }

    const { message, status, errors } = action.payload;
    if (status === 409 && errors?.confirmPossibleDuplicate === "required") {
      setConfirming(true);
      return;
    }
    setNotice({ tone: "red", text: message });
    // 404 already cleared the confirmation; 401 logs out.
    if (status !== 404 && status !== 401) {
      dispatch(refreshAdminOrder(orderId));
    }
  };

  const handleResendClick = () => {
    if (confirmation.requiresDuplicateConfirmation) {
      setConfirming(true);
    } else {
      resend(false);
    }
  };

  return (
    <section className="space-y-3 border-t border-cream-300 pt-5">
      <h3 className="text-caption font-semibold tracking-[0.14em] text-olive-800 uppercase">
        WhatsApp confirmation
      </h3>

      {confirmation && (
        <>
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.62rem] font-semibold tracking-wider uppercase ${BADGE_STYLES[badge.tone]}`}
          >
            {badge.label}
          </span>
          {errorText && (
            <p className="text-body-sm text-brown-800">{errorText}</p>
          )}
          {getHistory(confirmation).map((line) => (
            <p key={line} className="text-body-sm text-brown-500">
              {line}
            </p>
          ))}
        </>
      )}

      {notice && (
        <p
          role="status"
          className={`rounded-lg border px-4 py-3 text-body-sm ${NOTICE_STYLES[notice.tone]}`}
        >
          {notice.text}
        </p>
      )}

      {canResend && (
        <button
          type="button"
          onClick={handleResendClick}
          disabled={sending}
          className="btn btn-secondary px-4 py-2 text-[0.68rem] disabled:opacity-60"
        >
          {sending ? (
            <LoaderCircle {...iconProps(14)} className="animate-spin" />
          ) : (
            <Send {...iconProps(14)} />
          )}
          {sending ? "Sending…" : "Resend WhatsApp"}
        </button>
      )}

      {/* Portal: the drawer is transformed, which would trap a fixed dialog inside it. */}
      {createPortal(
        <ConfirmDialog
          open={confirming}
          title="Customer may already have this message"
          message="The last attempt timed out, so the customer might have received the confirmation already. Sending again could give them a duplicate."
          confirmLabel="Send anyway"
          loadingLabel="Sending…"
          onConfirm={() => resend(true)}
          onCancel={() => {
            if (!sending) setConfirming(false);
          }}
          loading={sending}
        />,
        document.body,
      )}
    </section>
  );
}
