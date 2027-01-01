import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  fetchAdminPaymentSettings,
  savePaymentSettings,
} from "../../../api/upiOrders";
import { iconProps } from "../../../lib/icons";
import { IMAGE_ACCEPT, isDemoUpiId, prepareImage } from "../../../lib/upiPayment";
import { AdminField, AdminInput } from "../../components/AdminFormFields";
import ConfirmDialog from "../../components/ConfirmDialog";

const BANK_FIELDS = [
  { key: "name", label: "Bank" },
  { key: "accountNumber", label: "Account number" },
  { key: "ifsc", label: "IFSC code" },
  { key: "branch", label: "Branch" },
];

function ImagePicker({ label, hint, value, onChange, previewClass }) {
  const [error, setError] = useState("");

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      onChange(await prepareImage(file));
    } catch (fileError) {
      setError(fileError.message);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-caption font-semibold tracking-[0.14em] text-olive-800 uppercase">
        {label}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        {value ? (
          <img
            src={value}
            alt={label}
            className={`rounded-md border border-cream-300 bg-white object-contain ${previewClass}`}
          />
        ) : null}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-olive-500 bg-white px-4 py-3 text-body-sm font-semibold text-olive-800 focus-within:ring-2 focus-within:ring-olive-600 hover:bg-olive-100">
          <ImagePlus {...iconProps(16)} />
          {value ? "Change picture" : "Upload picture"}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={handleFile}
            aria-label={label}
            className="sr-only"
          />
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="focus-ring rounded-sm px-3 py-3 text-body-sm font-semibold text-terracotta-600 hover:bg-cream-200"
          >
            Remove
          </button>
        ) : null}
      </div>
      <p className="text-xs text-brown-500">{hint}</p>
      {error ? <p className="text-xs text-terracotta-600">{error}</p> : null}
    </div>
  );
}

export default function PaymentSettingsPage() {
  const token = useSelector((state) => state.auth.token);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let active = true;
    fetchAdminPaymentSettings(token)
      .then((settings) => {
        if (!active) return;
        setSaved(settings);
        setForm(settings);
      })
      .catch((error) => {
        if (active) setMessage({ error: true, text: error.message });
      });
    return () => {
      active = false;
    };
  }, [token]);

  const update = (changes) => {
    setForm((prev) => ({ ...prev, ...changes }));
    setMessage(null);
  };
  const updateInvoice = (changes) =>
    update({ invoice: { ...form.invoice, ...changes } });

  const save = async () => {
    setSaving(true);
    try {
      const next = await savePaymentSettings(form, token);
      setSaved(next);
      setForm(next);
      setMessage({ text: "Saved. Customers see the new details straight away." });
    } catch (error) {
      setMessage({ error: true, text: error.message || "Could not save." });
    }
    setSaving(false);
    setAsking(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const paymentChanged =
      form.upiId.trim() !== saved.upiId || form.qrImage !== saved.qrImage;
    if (paymentChanged) setAsking(true);
    else save();
  };

  return (
    <>
      <div className="mb-6">
        <p className="section-label mb-2">Master Data</p>
        <h1 className="font-display text-display-sm text-brown-900">
          Payment &amp; Invoice
        </h1>
        <p className="mt-1 text-body-sm text-brown-500">
          The UPI details customers pay to, and the bank details and signature
          on invoices
        </p>
      </div>

      {form ? (
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
          <section className="card space-y-5 p-6">
            <h2 className="font-display text-lg text-brown-900">UPI payment</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="UPI ID" required>
                <AdminInput
                  value={form.upiId}
                  onChange={(event) => update({ upiId: event.target.value })}
                  aria-label="UPI ID"
                  placeholder="name@bank"
                  autoComplete="off"
                  spellCheck={false}
                />
              </AdminField>
              <AdminField label="Name shown in UPI app" required>
                <AdminInput
                  value={form.upiName}
                  onChange={(event) => update({ upiName: event.target.value })}
                  aria-label="Name shown in UPI app"
                  autoComplete="off"
                />
              </AdminField>
            </div>
            {isDemoUpiId(form.upiId) ? (
              <p className="text-xs text-terracotta-600">
                This is the demo UPI ID. It can&apos;t receive money.
              </p>
            ) : null}
            <ImagePicker
              label="Payment scanner"
              hint="Use the scanner for the same UPI ID. Without a picture, one is made from the UPI ID."
              value={form.qrImage}
              onChange={(qrImage) => update({ qrImage })}
              previewClass="max-h-56 w-44 p-2"
            />
          </section>

          <section className="card space-y-5 p-6">
            <h2 className="font-display text-lg text-brown-900">Invoice</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {BANK_FIELDS.map((field) => (
                <AdminField key={field.key} label={field.label}>
                  <AdminInput
                    value={form.invoice.bank[field.key]}
                    onChange={(event) =>
                      updateInvoice({
                        bank: {
                          ...form.invoice.bank,
                          [field.key]: event.target.value,
                        },
                      })
                    }
                    aria-label={field.label}
                    autoComplete="off"
                  />
                </AdminField>
              ))}
            </div>
            <p className="text-xs text-brown-500">
              Anything left empty is not printed on the invoice.
            </p>
            <ImagePicker
              label="Signature and stamp"
              hint="Printed above “Authorized Signatory”."
              value={form.invoice.signatureImage}
              onChange={(signatureImage) => updateInvoice({ signatureImage })}
              previewClass="h-20 w-48"
            />
          </section>

          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary px-6 py-3 text-[0.7rem] disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </form>
      ) : message ? null : (
        <p className="text-body-sm text-brown-500">Loading settings…</p>
      )}

      {message ? (
        <p
          role="status"
          className={`mt-4 max-w-2xl rounded-md border px-4 py-3 text-body-sm ${
            message.error
              ? "border-terracotta-400/40 bg-terracotta-500/10 text-terracotta-600"
              : "border-olive-400/40 bg-olive-100 text-olive-800"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <ConfirmDialog
        open={asking}
        tone="primary"
        title="Change where customers pay?"
        message={`New payments will go to ${form?.upiId.trim()}. Scan the picture once yourself to check that it shows the right name.`}
        confirmLabel="Yes, Save"
        loadingLabel="Saving…"
        onConfirm={save}
        onCancel={() => {
          if (!saving) setAsking(false);
        }}
        loading={saving}
      />
    </>
  );
}
