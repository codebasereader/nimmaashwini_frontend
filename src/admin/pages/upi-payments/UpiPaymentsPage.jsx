import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { iconProps } from "../../../lib/icons";
import { formatOrderDate } from "../../../lib/paymentOrder";
import {
  clearUpiOrderDetail,
  confirmUpiPayment,
  loadUpiOrderById,
  loadUpiOrders,
  rejectUpiPayment,
  upiOrderChanged,
} from "../../../store/slices/upiOrdersSlice";
import AdminDataTable from "../../components/AdminDataTable";
import { AdminInput, AdminSelect } from "../../components/AdminFormFields";
import AdminTabs from "../../components/AdminTabs";
import DatePresetButtons from "../../components/DatePresetButtons";
import DateRangeFilter from "../../components/DateRangeFilter";
import ConfirmDialog from "../../components/ConfirmDialog";
import OrderActionDialogs from "../../components/OrderActionDialogs";
import RefreshButton from "../../components/RefreshButton";
import { ALL_DATES, DATE_PRESETS } from "../../lib/datePresets";
import OrderLabelModal from "../orders/OrderLabelModal";
import { formatINR } from "../orders/orderMath";
import UpiPaymentDrawer from "./UpiPaymentDrawer";
import UpiStatusPill from "./UpiStatusPill";

const TABS = [
  { id: "all", label: "All", tone: "row-btn-blue", empty: "No UPI payments yet." },
  {
    id: "under_review",
    label: "To Verify",
    tone: "row-btn-amber",
    empty: "No payments to verify.",
  },
  {
    id: "awaiting_payment",
    label: "Not Sent Yet",
    tone: "row-btn-violet",
    empty: "No orders waiting for a WhatsApp screenshot.",
  },
  {
    id: "confirmed",
    label: "Confirmed",
    tone: "row-btn-green",
    empty: "No confirmed payments yet.",
  },
  {
    id: "rejected",
    label: "Rejected",
    tone: "row-btn-orange",
    empty: "No rejected payments.",
  },
  {
    id: "cancelled",
    label: "Cancelled",
    tone: "row-btn-red",
    empty: "No cancelled orders.",
  },
];

const UPI_DATE_PRESETS = [ALL_DATES, ...DATE_PRESETS];

/** An empty start or end date means no limit on that side. */
function isInRange(row, { fromDate, toDate }) {
  // en-CA gives YYYY-MM-DD, in the admin's own time zone.
  const day = new Date(row.createdAt).toLocaleDateString("en-CA");
  return (!fromDate || day >= fromDate) && (!toDate || day <= toDate);
}

const onlyDigits = (value) => String(value || "").replace(/\D/g, "");

const SEARCH_FIELDS = [
  {
    id: "phone",
    label: "Phone number",
    // Last 10 digits only, so "+91 98765 43210" finds "9876543210".
    matches: (row, query) => {
      // A reference like NAQNCGE4 must not match every phone with a 4 in it.
      if (!/^[+\d\s-]+$/.test(query)) return false;
      const digits = onlyDigits(query).slice(-10);
      return (
        digits !== "" &&
        [row.customer?.contactNumber, row.customer?.alternateNumber].some(
          (phone) => onlyDigits(phone).includes(digits),
        )
      );
    },
  },
  {
    id: "orderNumber",
    label: "Order number",
    matches: (row, query) =>
      includesText(row.orderNumber, query) ||
      includesText(row.cancelledOrderNumber, query),
  },
  {
    id: "reference",
    label: "Payment reference",
    matches: (row, query) => includesText(row.reference, query),
  },
  {
    id: "name",
    label: "Customer name",
    matches: (row, query) => includesText(row.customer?.name, query),
  },
];

function includesText(value, query) {
  return String(value || "").toLowerCase().includes(query.toLowerCase());
}

function matchesSearch(row, fieldId, query) {
  if (!query) return true;
  const fields =
    fieldId === "all"
      ? SEARCH_FIELDS
      : SEARCH_FIELDS.filter((field) => field.id === fieldId);
  return fields.some((field) => field.matches(row, query));
}

const columns = [
  {
    key: "reference",
    label: "Reference",
    render: (row) => (
      <span className="font-medium text-brown-900">{row.reference}</span>
    ),
  },
  { key: "orderNumber", label: "Order #", render: (row) => row.orderNumber || "—" },
  { key: "customer", label: "Customer", render: (row) => row.customer?.name || "—" },
  {
    key: "phone",
    label: "Phone",
    render: (row) => row.customer?.contactNumber || "—",
  },
  {
    key: "amount",
    label: "Amount",
    align: "right",
    render: (row) => formatINR(row.totalAmount),
  },
  {
    key: "status",
    label: "Status",
    render: (row) => <UpiStatusPill status={row.status} />,
  },
  {
    key: "createdAt",
    label: "Ordered",
    render: (row) => formatOrderDate(row.createdAt),
  },
  {
    key: "actions",
    label: "Actions",
    align: "right",
    render: (row) => (
      // No handler: the click reaches the row, which opens the payment.
      <button
        type="button"
        aria-label={`Open payment ${row.reference}`}
        className="row-btn row-btn-blue focus-ring"
      >
        Open
      </button>
    ),
  },
];

export default function UpiPaymentsPage() {
  const dispatch = useDispatch();
  const {
    items,
    status,
    error,
    selected,
    detailStatus,
    detailError,
    mutationStatus,
    mutationError,
  } = useSelector((state) => state.upiOrders);
  const [tab, setTab] = useState("under_review");
  const [searchField, setSearchField] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  // All dates by default, so an old unpaid order is never hidden.
  const [range, setRange] = useState(ALL_DATES.getRange);
  const [activePreset, setActivePreset] = useState(ALL_DATES.key);
  const [openId, setOpenId] = useState(null);
  const [asking, setAsking] = useState(false);
  const [orderAction, setOrderAction] = useState(null);
  const [label, setLabel] = useState(null);

  useEffect(() => {
    dispatch(loadUpiOrders());
  }, [dispatch]);

  const saving = mutationStatus === "loading";
  const activeTab = TABS.find((entry) => entry.id === tab);
  const query = searchInput.trim();
  const found = items.filter(
    (item) =>
      isInRange(item, range) && matchesSearch(item, searchField, query),
  );
  const inTab = (tabId) =>
    tabId === "all" ? found : found.filter((item) => item.status === tabId);
  const rows = inTab(tab);
  const tabs = TABS.map((entry) => ({
    id: entry.id,
    tone: entry.tone,
    label: `${entry.label} (${inTab(entry.id).length})`,
  }));

  const changeDate = (field) => (date) => {
    setRange((prev) => ({ ...prev, [field]: date }));
    setActivePreset(null);
  };

  const openPayment = (row) => {
    setOpenId(row.id);
    dispatch(loadUpiOrderById(row.id));
  };

  const closePayment = () => {
    setOpenId(null);
    dispatch(clearUpiOrderDetail());
  };

  const handleConfirm = async () => {
    await dispatch(confirmUpiPayment(openId));
    setAsking(false);
  };

  const handleAction = (type, order) => {
    if (type === "label") setLabel({ orders: [order], printDate: new Date() });
    else setOrderAction({ type, order });
  };

  const handleReject = async (reason) => {
    const action = await dispatch(rejectUpiPayment({ id: openId, reason }));
    return rejectUpiPayment.fulfilled.match(action);
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-label mb-2">Sales</p>
          <h1 className="font-display text-display-sm text-brown-900">
            UPI Payments
          </h1>
          <p className="mt-1 text-body-sm text-brown-500">
            Check each payment in your bank account, then confirm the order
          </p>
        </div>
        <RefreshButton
          onClick={() => dispatch(loadUpiOrders())}
          loading={status === "loading"}
        />
      </div>

      <div className="mb-4 space-y-3">
        <DatePresetButtons
          presets={UPI_DATE_PRESETS}
          activeKey={activePreset}
          onSelect={(next, key) => {
            setRange(next);
            setActivePreset(key);
          }}
        />
        <DateRangeFilter
          fromDate={range.fromDate}
          toDate={range.toDate}
          onFromChange={changeDate("fromDate")}
          onToChange={changeDate("toDate")}
        />
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-[12rem_minmax(0,24rem)_auto] sm:items-center">
        <AdminSelect
          value={searchField}
          onChange={(event) => setSearchField(event.target.value)}
          aria-label="Search by"
        >
          <option value="all">All</option>
          {SEARCH_FIELDS.map((field) => (
            <option key={field.id} value={field.id}>
              {field.label}
            </option>
          ))}
        </AdminSelect>
        <div className="relative">
          <Search
            {...iconProps(16)}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-brown-400"
          />
          <AdminInput
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              // The reference from WhatsApp can be under any status.
              setTab("all");
            }}
            placeholder={
              searchField === "all"
                ? "Payment reference, phone, order number…"
                : `Search by ${SEARCH_FIELDS.find((field) => field.id === searchField).label.toLowerCase()}`
            }
            className="pl-9"
            aria-label="Search UPI payments"
            name="admin-upi-search"
            autoComplete="off"
          />
        </div>
        {query ? (
          <button
            type="button"
            onClick={() => setSearchInput("")}
            className="row-btn row-btn-red focus-ring justify-self-start px-3.5 py-2"
          >
            <X {...iconProps(14)} />
            Clear
          </button>
        ) : null}
      </div>

      <AdminTabs tabs={tabs} activeId={tab} onChange={setTab} className="mb-5" />

      {error ? (
        <p className="mb-4 rounded-lg border border-terracotta-400/40 bg-terracotta-500/10 px-4 py-3 text-body-sm text-terracotta-600">
          {error}
        </p>
      ) : null}

      {status === "loading" && items.length === 0 ? (
        <p className="text-body-sm text-brown-500">Loading payments…</p>
      ) : (
        <AdminDataTable
          columns={columns}
          rows={rows}
          emptyMessage={
            query || range.fromDate || range.toDate
              ? "No payments here match your search and dates."
              : activeTab.empty
          }
          onRowClick={openPayment}
        />
      )}

      <UpiPaymentDrawer
        key={openId}
        open={Boolean(openId)}
        onClose={closePayment}
        order={selected?.id === openId ? selected : null}
        loading={detailStatus === "loading"}
        error={detailError}
        saving={saving}
        mutationError={mutationError}
        onConfirm={() => setAsking(true)}
        onReject={handleReject}
        onAction={handleAction}
      />

      <OrderActionDialogs
        action={orderAction}
        onClose={() => setOrderAction(null)}
        onDone={(_, order, changes) =>
          dispatch(upiOrderChanged({ id: order.id, changes }))
        }
      />

      <OrderLabelModal
        orders={label?.orders}
        printDate={label?.printDate}
        onClose={() => setLabel(null)}
      />

      <ConfirmDialog
        open={asking}
        tone="primary"
        title={`Is ${formatINR(selected?.totalAmount)} in your bank account?`}
        message="Screenshots can be faked, so check your bank or UPI app first. Confirming gives the order its number and sends the customer a WhatsApp message with the invoice."
        confirmLabel="Yes, Confirm"
        loadingLabel="Confirming…"
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!saving) setAsking(false);
        }}
        loading={saving}
      />
    </>
  );
}
