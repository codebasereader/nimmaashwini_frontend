import { RefreshCw } from "lucide-react";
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
} from "../../../store/slices/upiOrdersSlice";
import AdminDataTable from "../../components/AdminDataTable";
import AdminTabs from "../../components/AdminTabs";
import ConfirmDialog from "../../components/ConfirmDialog";
import { formatINR } from "../orders/orderMath";
import UpiPaymentDrawer from "./UpiPaymentDrawer";
import UpiStatusPill from "./UpiStatusPill";

const TABS = [
  { id: "under_review", label: "To Verify", empty: "No payments to verify." },
  {
    id: "awaiting_payment",
    label: "No Screenshot Yet",
    empty: "No orders waiting for a screenshot.",
  },
  { id: "confirmed", label: "Confirmed", empty: "No confirmed payments yet." },
  { id: "rejected", label: "Rejected", empty: "No rejected payments." },
];

const PROOF_LABELS = { upload: "Uploaded", whatsapp: "On WhatsApp" };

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
    key: "proof",
    label: "Screenshot",
    render: (row) => PROOF_LABELS[row.proofMethod] || "—",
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
        className="focus-ring rounded-sm px-3 py-1.5 text-[0.65rem] font-semibold tracking-wider text-olive-800 uppercase hover:bg-olive-100"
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
  const [openId, setOpenId] = useState(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    dispatch(loadUpiOrders());
  }, [dispatch]);

  const saving = mutationStatus === "loading";
  const activeTab = TABS.find((entry) => entry.id === tab);
  const rows = items.filter((item) => item.status === tab);
  const tabs = TABS.map((entry) => ({
    id: entry.id,
    label: `${entry.label} (${items.filter((item) => item.status === entry.id).length})`,
  }));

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
        <button
          type="button"
          onClick={() => dispatch(loadUpiOrders())}
          disabled={status === "loading"}
          className="btn btn-secondary px-4 py-2.5 text-[0.68rem] disabled:opacity-60"
        >
          <RefreshCw
            {...iconProps(14)}
            className={status === "loading" ? "animate-spin" : ""}
          />
          Refresh
        </button>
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
          emptyMessage={activeTab.empty}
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
      />

      <ConfirmDialog
        open={asking}
        tone="primary"
        title={`Is ${formatINR(selected?.totalAmount)} in your bank account?`}
        message="Screenshots can be faked, so check your bank or UPI app first. Confirming gives the order its number and sends the customer a WhatsApp message. It can't be undone."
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
