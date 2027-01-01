import {
  calcInclusiveGstBreakdown,
  COMPANY_STATE,
  normalizeState,
  TAX_TYPE_IGST,
} from "../gst.js";

/** Seller details as printed on the client's existing invoices. */
export const DEFAULT_SELLER = {
  name: "Ashwini Natural Products",
  gstin: "29BHWPA8153J1ZP",
  addressLines: [
    "Nanda Deepa Layout",
    "Rajarajeshwari Nagar Bengaluru",
    "Bengaluru Urban, KARNATAKA, 560098",
  ],
  mobile: "+91 6363250586, 08050108676",
  email: "ashwininaturalproducts@gmail.com",
  website: "ashwininaturalproducts.com",
};

const STATE_CODES = {
  "jammu and kashmir": "01", "himachal pradesh": "02", punjab: "03",
  chandigarh: "04", uttarakhand: "05", haryana: "06", delhi: "07",
  rajasthan: "08", "uttar pradesh": "09", bihar: "10", sikkim: "11",
  "arunachal pradesh": "12", nagaland: "13", manipur: "14", mizoram: "15",
  tripura: "16", meghalaya: "17", assam: "18", "west bengal": "19",
  jharkhand: "20", odisha: "21", chhattisgarh: "22", "madhya pradesh": "23",
  gujarat: "24", "dadra and nagar haveli and daman and diu": "26",
  maharashtra: "27", karnataka: "29", goa: "30", lakshadweep: "31",
  kerala: "32", "tamil nadu": "33", puducherry: "34",
  "andaman and nicobar islands": "35", telangana: "36",
  "andhra pradesh": "37", ladakh: "38",
};

const STATE_SPELLINGS = {
  orissa: "odisha", pondicherry: "puducherry", uttaranchal: "uttarakhand",
  "new delhi": "delhi", "nct of delhi": "delhi", "jammu & kashmir": "jammu and kashmir",
  "andaman & nicobar islands": "andaman and nicobar islands",
  "dadra and nagar haveli": "dadra and nagar haveli and daman and diu",
  "daman and diu": "dadra and nagar haveli and daman and diu",
};

function placeOfSupply(state) {
  const name = normalizeState(state) || COMPANY_STATE;
  const key = name.toLowerCase();
  const code = STATE_CODES[STATE_SPELLINGS[key] || key];
  return `${code ? `${code}-` : ""}${name.toUpperCase()}`;
}

const round = (value) => Math.round((Number(value) || 0) * 100) / 100;
const sum = (rows, key) => round(rows.reduce((total, row) => total + row[key], 0));

/** Turns an order into the figures printed on its invoice. */
export function buildInvoiceData(order) {
  const customer = order.customer || {};
  const lines = (order.items || []).map((item) => {
    const quantity = Number(item.quantity) || 0;
    const total = round(item.lineTotal ?? (Number(item.unitPrice) || 0) * quantity);
    // Old orders have no stored tax split, so work it out the same way.
    const tax =
      item.taxable != null && item.taxAmount != null
        ? {
            taxable: round(item.taxable),
            taxAmount: round(item.taxAmount),
            taxRate: Number(item.taxRate) || 0,
            cgstAmount: round(item.cgstAmount),
            sgstAmount: round(item.sgstAmount),
            igstAmount: round(item.igstAmount),
          }
        : calcInclusiveGstBreakdown({
            inclusiveAmount: total,
            taxRate: item.taxRate ?? order.taxRate ?? 5,
            state: customer.state,
          });
    return {
      name: [item.name, item.variantLabel && !item.name?.includes(item.variantLabel) ? `(${item.variantLabel})` : ""]
        .filter(Boolean)
        .join(" "),
      hsn: item.hsn || item.hsnSac || "-",
      quantity,
      unit: item.unit || "",
      total,
      rate: quantity ? round(tax.taxable / quantity) : 0,
      taxable: tax.taxable,
      taxAmount: tax.taxAmount,
      taxRate: tax.taxRate,
      cgst: tax.cgstAmount,
      sgst: tax.sgstAmount,
      igst: tax.igstAmount,
    };
  });

  const igst = sum(lines, "igst");
  const interState = order.taxType ? order.taxType === TAX_TYPE_IGST : igst > 0;

  const taxGroups = [];
  for (const line of lines) {
    let group = taxGroups.find(
      (entry) => entry.hsn === line.hsn && entry.taxRate === line.taxRate,
    );
    if (!group) {
      group = { hsn: line.hsn, taxRate: line.taxRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, taxAmount: 0 };
      taxGroups.push(group);
    }
    for (const key of ["taxable", "cgst", "sgst", "igst", "taxAmount"]) {
      group[key] = round(group[key] + line[key]);
    }
  }

  return {
    number: order.orderNumber,
    date: order.paidAt || order.orderDate || order.createdAt,
    customer: {
      name: customer.name || "—",
      phone: customer.contactNumber || "—",
      addressLines: [
        customer.address,
        customer.landmark,
        [customer.city, String(customer.state || "").toUpperCase(), customer.pincode]
          .filter(Boolean)
          .join(", "),
      ].filter(Boolean),
      placeOfSupply: placeOfSupply(customer.state),
    },
    lines,
    taxGroups,
    interState,
    taxable: sum(lines, "taxable"),
    cgst: sum(lines, "cgst"),
    sgst: sum(lines, "sgst"),
    igst,
    taxAmount: sum(lines, "taxAmount"),
    total: round(order.totalAmount ?? sum(lines, "total")),
    totalQuantity: lines.reduce((total, line) => total + line.quantity, 0),
  };
}
