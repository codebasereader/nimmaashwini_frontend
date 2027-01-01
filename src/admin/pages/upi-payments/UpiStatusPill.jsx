import { UPI_STATUS_LABELS } from "../../../lib/upiPayment";

const STYLES = {
  under_review: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  rejected: "bg-orange-100 text-orange-800",
  cancelled: "bg-rose-100 text-rose-800",
  awaiting_payment: "bg-sky-100 text-sky-800",
};

export default function UpiStatusPill({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.62rem] font-semibold tracking-wider uppercase ${
        STYLES[status] || "bg-cream-300 text-brown-600"
      }`}
    >
      {UPI_STATUS_LABELS[status] || status}
    </span>
  );
}
