import { MapPin, Package, Phone } from "lucide-react";
import { iconProps } from "../../lib/icons";
import {
  formatCustomerAddress,
  formatOrderDate,
  formatOrderMoney,
} from "../../lib/paymentOrder";

function DetailBlock({ label, children }) {
  return (
    <div className="rounded-xl border border-cream-300 bg-cream-50/80 p-4 sm:p-5">
      <p className="text-caption mb-2 font-semibold tracking-[0.14em] text-olive-800 uppercase">
        {label}
      </p>
      <div className="text-body-sm leading-relaxed text-brown-800">{children}</div>
    </div>
  );
}

/** Paid-order details. Phone and address arrive masked from the backend. */
export default function OrderConfirmationDetails({ order, merchantOrderId }) {
  const customer = order.customer || {};
  const items = order.items || [];
  const currency = order.currency || "INR";
  const addressText = formatCustomerAddress(customer);

  return (
    <div className="mt-6 space-y-4 sm:mt-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <DetailBlock label="Order summary">
          <p>
            <span className="text-brown-500">Order number:</span>{" "}
            <span className="font-medium text-brown-900">
              {order.orderNumber || "—"}
            </span>
          </p>
          <p className="mt-1">
            <span className="text-brown-500">Placed:</span>{" "}
            {formatOrderDate(order.paidAt || order.updatedAt || order.createdAt)}
          </p>
          <p className="mt-1">
            <span className="text-brown-500">Payment:</span>{" "}
            {order.paymentStatus || "COMPLETED"}
          </p>
          {merchantOrderId ? (
            <p className="mt-1 break-all">
              <span className="text-brown-500">Reference:</span>{" "}
              {merchantOrderId}
            </p>
          ) : null}
        </DetailBlock>

        <DetailBlock label="Amount paid">
          <p className="font-display text-2xl font-semibold text-olive-800">
            {formatOrderMoney(
              order.totalAmount ?? order.subtotal,
              currency,
            )}
          </p>
        </DetailBlock>
      </div>

      <DetailBlock label="Delivery address">
        <div className="flex gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-olive-100 text-olive-800">
            <MapPin {...iconProps(16)} />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="font-medium text-brown-900">
              {customer.name || "—"}
            </p>
            {customer.contactNumber ? (
              <p className="flex items-center gap-1.5 text-brown-700">
                <Phone {...iconProps(14)} />
                {customer.contactNumber}
                {customer.alternateNumber
                  ? ` · ${customer.alternateNumber}`
                  : ""}
              </p>
            ) : null}
            <p className="whitespace-pre-line text-brown-700">
              {addressText || "—"}
            </p>
          </div>
        </div>
      </DetailBlock>

      <DetailBlock label="Items ordered">
        <ul className="divide-y divide-cream-300">
          {items.map((item, index) => (
            <li
              key={`${item.productId || item.slug || "item"}-${index}`}
              className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-100 text-olive-800">
                  <Package {...iconProps(16)} />
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-brown-900">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-brown-500">
                    {[item.variantLabel, `Qty ${item.quantity}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <p className="shrink-0 font-medium text-brown-900">
                {formatOrderMoney(
                  item.lineTotal ??
                    (Number(item.unitPrice) || 0) *
                      (Number(item.quantity) || 0),
                  currency,
                )}
              </p>
            </li>
          ))}
        </ul>
      </DetailBlock>

      <div className="product-info-panel space-y-2 p-5 text-body-sm sm:p-6">
        <div className="flex justify-between text-brown-600">
          <span>Subtotal</span>
          <span>
            {formatOrderMoney(
              order.subtotal ?? order.totalAmount,
              currency,
            )}
          </span>
        </div>
        <div className="flex justify-between border-t border-cream-300 pt-3 font-display text-lg font-semibold text-brown-900">
          <span>Total paid</span>
          <span className="text-olive-800">
            {formatOrderMoney(
              order.totalAmount ?? order.subtotal,
              currency,
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
