import { FileText } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import { iconProps } from "../../lib/icons";
import { getOrderNumber } from "../../lib/order";

/** Invoices are in rupees, so orders in other currencies are left out. */
const canInvoice = (order) =>
  Boolean(getOrderNumber(order)) && (order.currency || "INR") === "INR";

/** Downloads one PDF with an invoice for each paid order; unpaid ones are left out. */
export default function InvoiceButton({ orders, compact = false }) {
  const token = useSelector((state) => state.auth.token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const invoiceable = orders.filter(canInvoice);

  const handleClick = async (event) => {
    event.stopPropagation();
    setBusy(true);
    setError("");
    try {
      const { downloadInvoices } = await import("../../lib/invoice/downloadInvoice");
      await downloadInvoices(invoiceable, token);
    } catch (downloadError) {
      setError(downloadError.message || "The invoice couldn't be made.");
    }
    setBusy(false);
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy || invoiceable.length === 0}
        className={
          compact
            ? "row-btn row-btn-teal focus-ring"
            : "row-btn row-btn-teal row-btn-lg focus-ring"
        }
      >
        <FileText {...iconProps(compact ? 13 : 16)} className="shrink-0" />
        {busy
          ? "Preparing…"
          : orders.length > 1
            ? `Invoices (${invoiceable.length})`
            : compact
              ? "Invoice"
              : "Download Invoice"}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-terracotta-600">
          {error}
        </span>
      ) : null}
    </span>
  );
}
