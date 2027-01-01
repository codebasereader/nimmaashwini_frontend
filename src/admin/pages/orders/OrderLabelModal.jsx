import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, MapPin, Package, Phone, Printer, X } from "lucide-react";
import { iconProps } from "../../../lib/icons";
import { isCancelledOrder, isPaidOrder } from "../../../lib/order";

const MAX_ITEM_LINES = 3;
const SENDER_CUSTOMER_ID = "1825201953";

function formatLabelDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

const FULL_ITEMS_MIN_FIT = 0.8;
const MIN_FIT = 0.6;
const FIT_STEP = 0.04;

/**
 * Shrink the delivery text until the whole address fits. If that would make it
 * too small, collapse the items list first and use the space it frees.
 */
function fitDeliveryText(sheet) {
  const block = sheet.querySelector("[data-label-address]");
  if (!block) return;
  // Rounding can report 1px over; the block's bottom padding absorbs it.
  const fits = () => block.scrollHeight <= block.clientHeight + 1;

  const shrinkTo = (minimum) => {
    for (let fit = 1; fit >= minimum; fit -= FIT_STEP) {
      sheet.style.setProperty("--label-fit", fit.toFixed(2));
      if (fits()) return true;
    }
    return false;
  };

  delete sheet.dataset.compact;
  if (shrinkTo(FULL_ITEMS_MIN_FIT)) return;
  sheet.dataset.compact = "true";
  shrinkTo(MIN_FIT);
}

function fitText(points) {
  return `calc(${points}pt * var(--label-fit, 1))`;
}

/**
 * Shipping label for a 4in x 4in thermal sheet. Sizes are in mm/pt so the
 * printed output matches the sheet regardless of screen DPI. Black and white
 * only, with bold text: the client's label printer has no colour.
 */
function OrderLabel({ order, printDate }) {
  const customer = order?.customer || {};
  const items = order?.items || [];
  const shownItems = items.slice(0, MAX_ITEM_LINES);
  const hiddenCount = items.length - shownItems.length;
  const totalUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0,
  );

  const cityLine = [customer.city, customer.state].filter(Boolean).join(", ");

  const sheetRef = useCallback((sheet) => {
    if (!sheet) return;
    fitDeliveryText(sheet);
    // Text is wider or narrower once the web fonts arrive.
    document.fonts?.ready.then(() => fitDeliveryText(sheet));
  }, []);

  return (
    <div
      ref={sheetRef}
      className="label-sheet group/label relative flex flex-col overflow-hidden bg-white font-sans text-black"
      style={{ width: "100mm", height: "100mm", border: "0.7mm solid #000" }}
    >
      <img
        src="/anp_logo_watermark.webp"
        alt=""
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 object-contain"
        style={{ top: "15.5mm", height: "69mm" }}
      />

      {/* Brand header */}
      <div
        className="relative flex shrink-0 items-center gap-[2.5mm] border-b-[0.7mm] border-black bg-white px-[3mm]"
        style={{ height: "15mm" }}
      >
        <img
          src="/anp_logo_bw.webp"
          alt=""
          className="shrink-0 object-contain"
          style={{ width: "10mm", height: "13mm" }}
        />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="font-bold tracking-[0.06em] text-black" style={{ fontSize: "13pt" }}>
            NIMMA ASHWINI
          </p>
          <p className="font-semibold text-black" style={{ fontSize: "6.5pt" }}>
            nimmaashwini.com
          </p>
        </div>
        <div className="shrink-0 text-right leading-tight text-black">
          <p className="font-bold tracking-[0.1em] text-inherit uppercase" style={{ fontSize: "6pt" }}>
            Order
          </p>
          <p className="font-bold text-inherit" style={{ fontSize: "9.5pt" }}>
            {order?.orderNumber || "—"}
          </p>
          <p className="font-semibold text-inherit" style={{ fontSize: "6.5pt" }}>
            {formatLabelDate(printDate)}
          </p>
        </div>
      </div>

      {/* Deliver to */}
      <div className="relative flex flex-1 gap-[2.5mm] px-[3mm] py-[2mm]" style={{ minHeight: 0 }}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <p
            className="mb-[1mm] inline-flex shrink-0 self-start items-center gap-[1mm] rounded-sm bg-black px-[1.6mm] py-[0.5mm] font-bold tracking-[0.12em] text-white uppercase"
            style={{ fontSize: "6.5pt" }}
          >
            <MapPin size={7} strokeWidth={2.5} aria-hidden="true" />
            Deliver to
          </p>
          <div data-label-address className="min-h-0 overflow-hidden pb-[0.5mm] break-words">
          <p
            className="leading-tight font-bold text-inherit"
            style={{ fontSize: fitText(13) }}
          >
            {customer.name || "—"}
          </p>
          <p
            className="mt-[0.8mm] leading-snug font-semibold text-inherit"
            style={{ fontSize: fitText(8.5) }}
          >
            {customer.address}
            {customer.landmark ? `, ${customer.landmark}` : ""}
          </p>
          <p className="mt-[0.4mm] leading-snug font-bold text-inherit" style={{ fontSize: fitText(8.5) }}>
            {cityLine}
            {customer.country && customer.country !== "India"
              ? `, ${customer.country}`
              : ""}
          </p>
          </div>
          <p
            className="mt-[1mm] flex shrink-0 items-baseline gap-[1mm] font-bold text-inherit"
            style={{ fontSize: "11pt" }}
          >
            <Phone size={11} strokeWidth={2.5} aria-hidden="true" className="self-center" />
            {customer.contactNumber || "—"}
            {customer.alternateNumber && (
              <span className="font-bold" style={{ fontSize: "7pt" }}>
                / {customer.alternateNumber}
              </span>
            )}
          </p>
        </div>

        <div
          className="flex shrink-0 flex-col items-center justify-center self-start rounded-md border-[0.7mm] border-black bg-white text-center"
          style={{ width: "21mm", padding: "1.6mm 1mm" }}
        >
          <p
            className="font-bold tracking-[0.16em] text-black uppercase"
            style={{ fontSize: "6.5pt" }}
          >
            PIN
          </p>
          <p className="leading-none font-bold text-inherit" style={{ fontSize: "13pt" }}>
            {customer.pincode || "—"}
          </p>
        </div>
      </div>

      {/* Items */}
      <div
        className="relative mx-[3mm] mb-[1.5mm] shrink-0 rounded-md border-[0.4mm] border-black font-semibold"
        style={{ fontSize: "7.5pt" }}
      >
        <p
          className="flex items-center justify-between border-b-[0.3mm] border-black px-[2mm] py-[0.5mm] font-bold tracking-[0.12em] text-black uppercase"
          style={{ fontSize: "6.5pt" }}
        >
          <span className="inline-flex items-center gap-[1mm]">
            <Package size={7} strokeWidth={2.5} aria-hidden="true" />
            Items
          </span>
          <span>{totalUnits} pc</span>
        </p>
        <ul className="px-[2mm] py-[0.8mm] leading-snug">
          {shownItems.map((item, index) => (
            <li
              key={`${item.productId}-${item.variantId || index}`}
              className={`flex gap-[1.5mm] ${
                index > 0 ? "group-data-[compact]/label:hidden" : ""
              }`}
            >
              <span className="w-[6mm] shrink-0 font-bold">{item.quantity}×</span>
              <span className="min-w-0 flex-1 truncate">
                {item.name}
                {item.variantLabel ? ` (${item.variantLabel})` : ""}
              </span>
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="font-bold group-data-[compact]/label:hidden">
              + {hiddenCount} more item{hiddenCount > 1 ? "s" : ""}
            </li>
          )}
          {items.length > 1 && (
            <li className="hidden font-bold group-data-[compact]/label:block">
              + {items.length - 1} more item{items.length > 2 ? "s" : ""}
            </li>
          )}
          {items.length === 0 && <li>—</li>}
        </ul>
      </div>

      {/* From */}
      <div
        className="relative mx-[3mm] mb-[1.5mm] shrink-0 rounded-md border-[0.3mm] border-dashed border-black px-[2mm] py-[0.8mm] leading-snug font-semibold"
        style={{ fontSize: "6.2pt" }}
      >
        <div className="flex items-center justify-between gap-[1mm]">
          <p className="font-bold text-inherit uppercase">
            From: Ashwini Natural Products
          </p>
          <p className="shrink-0 rounded-sm bg-black px-[1.4mm] font-bold text-white">
            ID: {SENDER_CUSTOMER_ID}
          </p>
        </div>
        <p className="text-inherit">
          #47, 2nd Cross, Nanda Deepa Layout, RR Nagar, Bangalore - 560098
        </p>
        <p className="text-inherit">
          ashwininaturalproducts@gmail.com · Ph: 6363250586
        </p>
      </div>

      {/* Prepaid */}
      <div
        className="relative flex shrink-0 items-center justify-between bg-black px-[3mm] text-white"
        style={{ height: "12.5mm" }}
      >
        <div className="leading-none">
          <p
            className="font-bold tracking-[0.14em] text-inherit"
            style={{ fontSize: "17pt" }}
          >
            PREPAID
          </p>
          <p
            className="mt-[0.8mm] font-bold tracking-[0.04em] text-inherit uppercase"
            style={{ fontSize: "6.2pt" }}
          >
            Payment received · Do not collect any cash
          </p>
        </div>
        <div
          className="rounded-md border-[0.4mm] border-white text-center leading-tight"
          style={{ padding: "1mm 2.2mm" }}
        >
          <p style={{ fontSize: "5.5pt" }} className="font-bold tracking-[0.1em] text-inherit uppercase">
            Collect
          </p>
          <p className="font-bold text-inherit" style={{ fontSize: "11pt" }}>
            ₹0
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Preview + print dialog for one or many orders (one 4x4 inch page each).
 * Rendered in a portal so print CSS can isolate it. Unpaid orders are left
 * out, because every label says PREPAID. The browser picks the printer: a web
 * page can neither detect nor choose one.
 */
export default function OrderLabelModal({ orders, printDate, onClose }) {
  const open = Boolean(orders?.length);
  const previewRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canPrint = (order) => isPaidOrder(order) && !isCancelledOrder(order);
  const printable = orders.filter(canPrint);
  const count = printable.length;
  const unpaid = orders.filter((order) => !canPrint(order));

  const handlePrint = async () => {
    // Printing before these load would leave blank logos or the wrong font.
    const images = [...(previewRef.current?.querySelectorAll("img") || [])];
    await Promise.allSettled([
      document.fonts?.ready,
      ...images.map((image) => image.decode()),
    ]);
    window.print();
  };

  return createPortal(
    <div
      className="label-modal-backdrop fixed inset-0 z-[360] flex overflow-y-auto bg-olive-950/55 p-4"
      onClick={onClose}
    >
      <div
        className="label-modal-panel m-auto w-full max-w-[28rem] rounded-xl border border-cream-300 bg-cream-50 shadow-[var(--shadow-card-hover)]"
        role="dialog"
        aria-modal="true"
        aria-label="Shipping labels"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="label-modal-chrome flex items-start justify-between gap-3 border-b border-cream-300 px-5 py-4">
          <div>
            <h3 className="font-display text-xl text-brown-900">
              {count > 1 ? `${count} shipping labels` : "Shipping label"}
            </h3>
            <p className="text-body-sm text-brown-500">
              {count === 1 ? printable[0].orderNumber : "One label per page"} ·
              4 × 4 inch thermal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="focus-ring rounded-sm p-1.5 text-brown-500 hover:bg-cream-200"
          >
            <X {...iconProps(18)} />
          </button>
        </div>

        <div
          ref={previewRef}
          className="label-preview flex max-h-[60vh] flex-col items-center gap-5 overflow-y-auto px-5 py-5"
        >
          {printable.map((order) => (
            <div
              key={order.id || order.orderNumber}
              className="label-page shrink-0 shadow-[0_6px_24px_rgba(61,74,34,0.18)]"
            >
              <OrderLabel order={order} printDate={printDate} />
            </div>
          ))}
        </div>

        <div className="label-modal-chrome space-y-3 border-t border-cream-300 px-5 py-4">
          {unpaid.length > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-gold-500/50 bg-gold-100 px-3 py-2 text-body-sm text-brown-800">
              <AlertTriangle {...iconProps(16)} className="mt-0.5 shrink-0" />
              <span>
                Not paid, so no label:{" "}
                {unpaid
                  .map((order) => order.customer?.name || "Unnamed customer")
                  .join(", ")}
              </span>
            </p>
          )}
          {count > 0 && (
            <p className="text-xs text-brown-500">
              In the print window, check that your label printer is the
              destination, paper is 4 × 4 inch, margins are “None” and scale is
              100%.
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary px-5 py-2.5 text-[0.7rem]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={count === 0}
              className="btn btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-[0.7rem] disabled:opacity-50"
            >
              <Printer {...iconProps(16)} />
              {count > 1 ? `Print Labels (${count})` : "Print Label"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
