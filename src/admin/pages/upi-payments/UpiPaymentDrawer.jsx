import { useState } from "react";
import { formatINR } from "../orders/orderMath";
import { formatOrderDate } from "../../../lib/paymentOrder";
import { UPI_STATUS_LABELS } from "../../../lib/upiPayment";
import { getWhatsAppBadge } from "../../../lib/whatsappConfirmation";
import AdminDrawer from "../../components/AdminDrawer";
import { AdminField, AdminTextarea } from "../../components/AdminFormFields";
import UpiStatusPill from "./UpiStatusPill";

const ERROR_BOX =
  "rounded-lg border border-terracotta-400/40 bg-terracotta-500/10 px-4 py-3 text-body-sm text-terracotta-600";

function Section({ title, children }) {
  return (
    <section className="space-y-3 border-t border-cream-300 pt-5">
      <h3 className="text-caption font-semibold tracking-[0.14em] text-olive-800 uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div className="space-y-1">
      <p className="text-[0.65rem] font-semibold tracking-wider text-brown-400 uppercase">
        {label}
      </p>
      <p className="text-body-sm break-words text-brown-800">{value || "—"}</p>
    </div>
  );
}

function WhatsAppSection({ confirmation }) {
  const demo = confirmation.status === "DEMO";
  return (
    <Section title="WhatsApp confirmation">
      <p className="text-body-sm font-semibold text-brown-800">
        {demo
          ? "Demo, not sent. In the live version, this message goes to the customer automatically."
          : getWhatsAppBadge(confirmation.status).label}
      </p>
      {confirmation.message ? (
        <p className="rounded-lg bg-olive-100 px-4 py-3 text-body-sm whitespace-pre-line text-brown-900">
          {confirmation.message}
        </p>
      ) : null}
    </Section>
  );
}

/** Render with key={order id} so a half-typed reason doesn't carry over. */
export default function UpiPaymentDrawer({
  open,
  onClose,
  order,
  loading,
  error,
  saving,
  mutationError,
  onConfirm,
  onReject,
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const customer = order?.customer || {};
  const canDecide = order && order.status !== "confirmed";

  const handleReject = async () => {
    if (await onReject(reason.trim())) setRejecting(false);
  };

  const footer = !canDecide ? null : rejecting ? (
    <div className="space-y-3">
      <AdminField label="Reason (the customer will see this)" required>
        <AdminTextarea
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="e.g. We could not find this payment in our account."
          autoFocus
        />
      </AdminField>
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={() => setRejecting(false)}
          disabled={saving}
          className="btn btn-secondary px-4 py-2.5 text-[0.68rem]"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleReject}
          disabled={saving || !reason.trim()}
          className="btn rounded-sm bg-terracotta-600 px-4 py-2.5 text-[0.68rem] text-white hover:bg-terracotta-500 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Reject Payment"}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex justify-end gap-3">
      {order.status === "rejected" ? null : (
        <button
          type="button"
          onClick={() => setRejecting(true)}
          disabled={saving}
          className="btn btn-secondary px-4 py-2.5 text-[0.68rem]"
        >
          Reject
        </button>
      )}
      <button
        type="button"
        onClick={onConfirm}
        disabled={saving}
        className="btn btn-primary px-4 py-2.5 text-[0.68rem] disabled:opacity-60"
      >
        {saving ? "Saving…" : "Confirm Payment"}
      </button>
    </div>
  );

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="UPI Payment"
      subtitle={order ? order.orderNumber || order.reference : undefined}
      size="lg"
      footer={footer}
    >
      {loading ? (
        <p className="text-body-sm text-brown-500">Loading payment…</p>
      ) : null}
      {error ? <p className={ERROR_BOX}>{error}</p> : null}
      {order ? (
        <div className="space-y-5">
          {mutationError ? <p className={ERROR_BOX}>{mutationError}</p> : null}

          <div className="flex items-center justify-between gap-4">
            <UpiStatusPill status={order.status} />
            <p className="font-display text-2xl font-semibold text-olive-800">
              {formatINR(order.totalAmount)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Detail label="Payment reference" value={order.reference} />
            <Detail
              label="Order number"
              value={order.orderNumber || "Given after you confirm"}
            />
            <Detail label="UPI transaction ID" value={order.utr} />
            <Detail label="Ordered" value={formatOrderDate(order.createdAt)} />
          </div>

          {order.status === "rejected" ? (
            <Detail
              label={`${UPI_STATUS_LABELS.rejected} because`}
              value={order.rejectionReason}
            />
          ) : null}

          {order.whatsappConfirmation ? (
            <WhatsAppSection confirmation={order.whatsappConfirmation} />
          ) : null}

          <Section title="Payment screenshot">
            {order.screenshot ? (
              <img
                src={order.screenshot}
                alt={`Payment screenshot from ${customer.name || "customer"}`}
                className="mx-auto max-w-full rounded-md border border-cream-300"
              />
            ) : (
              <p className="text-body-sm text-brown-600">
                {order.proofMethod === "whatsapp"
                  ? `The customer chose to send it on WhatsApp. Look for payment reference ${order.reference} there.`
                  : "The customer has not sent a screenshot yet."}
              </p>
            )}
          </Section>

          <Section title="Customer">
            <div className="grid grid-cols-2 gap-4">
              <Detail label="Name" value={customer.name} />
              <Detail label="Phone" value={customer.contactNumber} />
            </div>
            <Detail
              label="Address"
              value={[
                customer.address,
                customer.landmark,
                customer.city,
                customer.district,
                customer.state,
                customer.pincode,
              ]
                .filter(Boolean)
                .join(", ")}
            />
          </Section>

          <Section title="Items">
            <ul className="divide-y divide-cream-300 text-body-sm">
              {(order.items || []).map((item) => (
                <li
                  key={`${item.productId}-${item.variantId}`}
                  className="flex justify-between gap-4 py-2"
                >
                  <span className="text-brown-800">
                    {item.name}
                    {item.variantLabel ? ` (${item.variantLabel})` : ""} ×{" "}
                    {item.quantity}
                  </span>
                  <span className="font-medium text-brown-900">
                    {formatINR(item.lineTotal)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      ) : null}
    </AdminDrawer>
  );
}
