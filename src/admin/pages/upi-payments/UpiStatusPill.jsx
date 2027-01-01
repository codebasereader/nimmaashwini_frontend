import { UPI_STATUS_LABELS } from "../../../lib/upiPayment";

const STYLES = {
  under_review: "bg-amber-100 text-amber-800",
  confirmed: "bg-olive-100 text-olive-800",
  rejected: "bg-terracotta-500/15 text-terracotta-600",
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
