// fontkit needs this global to shape Kannada, so it must load first.
import "regenerator-runtime/runtime.js";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import { amountInWords } from "./amountInWords.js";
import { buildInvoiceData, DEFAULT_SELLER } from "./invoiceData.js";

/**
 * Draws tax invoices as an A4 PDF, one or more orders per file. It uses no
 * browser APIs, so the backend can run this same folder in Node to make the PDF
 * it sends on WhatsApp. See docs/INVOICE_AND_WHATSAPP_BACKEND.md
 */
const PAGE = { width: 595.28, height: 841.89 };
const LEFT = 24;
const RIGHT = PAGE.width - 24;
const BOTTOM = 60;

const BLUE = rgb(0.16, 0.42, 0.91);
const LINE = rgb(0.2, 0.39, 0.78);
const SOFT_LINE = rgb(0.7, 0.77, 0.83);
const HEAD_FILL = rgb(0.96, 0.98, 1);
const TEXT = rgb(0.1, 0.11, 0.13);
const MUTED = rgb(0.27, 0.29, 0.33);
const GREEN = rgb(0.2, 0.66, 0.33);
const WHITE = rgb(1, 1, 1);

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
const rupees = (value) => `₹${money(value)}`;
const percent = (value) => `${Number(value.toFixed(2))}%`;

function formatDate(value) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

/** Text drawing that switches to the Kannada font when a customer typed in Kannada. */
function createWriter(fonts) {
  const supported = new Map(
    Object.values(fonts).map((font) => [font, new Set(font.getCharacterSet())]),
  );

  const runs = (text, font) => {
    const fallback = font === fonts.regular ? fonts.kannada : fonts.kannadaBold;
    const result = [];
    for (const char of String(text ?? "").normalize("NFC").replace(/\s/g, " ")) {
      const code = char.codePointAt(0);
      const joiner = code === 0x200c || code === 0x200d;
      let use = font;
      let shown = char;
      if (joiner) use = result.at(-1)?.font ?? font;
      else if (!supported.get(font).has(code)) {
        if (supported.get(fallback).has(code)) use = fallback;
        else shown = "?";
      }
      if (joiner && use === font) continue;
      const last = result.at(-1);
      if (last?.font === use) last.text += shown;
      else result.push({ font: use, text: shown });
    }
    return result;
  };

  const width = (text, font, size) =>
    runs(text, font).reduce(
      (total, run) => total + run.font.widthOfTextAtSize(run.text, size),
      0,
    );

  const draw = (page, text, { x, y, size = 9, font = fonts.regular, color = TEXT, align = "left", spacing = 0 }) => {
    let cursor = align === "right" ? x - width(text, font, size) : x;
    if (align === "center") cursor = x - width(text, font, size) / 2;
    if (spacing) {
      for (const char of text) {
        page.drawText(char, { x: cursor, y, size, font, color });
        cursor += font.widthOfTextAtSize(char, size) + spacing;
      }
      return;
    }
    for (const run of runs(text, font)) {
      page.drawText(run.text, { x: cursor, y, size, font: run.font, color });
      cursor += run.font.widthOfTextAtSize(run.text, size);
    }
  };

  const wrap = (text, font, size, maxWidth) => {
    const lines = [];
    let line = "";
    const push = () => {
      if (line) lines.push(line);
      line = "";
    };
    for (const word of String(text ?? "").split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (width(next, font, size) <= maxWidth) {
        line = next;
        continue;
      }
      push();
      // A single word longer than the column has to be cut.
      for (const char of word) {
        if (width(line + char, font, size) > maxWidth) push();
        line += char;
      }
    }
    push();
    return lines;
  };

  return { draw, width, wrap };
}

function drawLine(page, y, { from = LEFT, to = RIGHT, color = LINE, thickness = 0.9 } = {}) {
  page.drawLine({ start: { x: from, y }, end: { x: to, y }, color, thickness });
}

function drawInvoice(doc, { order, seller, fonts, writer, logo, signature }) {
  const { draw, width, wrap } = writer;
  const { regular, semibold, bold } = fonts;
  const data = buildInvoiceData(order);
  const pages = [];
  let page;
  let y;

  const addPage = () => {
    page = doc.addPage([PAGE.width, PAGE.height]);
    pages.push(page);
    y = PAGE.height - 34;
  };
  const ensure = (height) => {
    if (y - height < BOTTOM) {
      addPage();
      return true;
    }
    return false;
  };

  addPage();
  draw(page, "TAX INVOICE", { x: LEFT, y, size: 11.5, font: bold, color: BLUE, spacing: 1.6 });
  const recipient = "ORIGINAL FOR RECIPIENT";
  draw(page, recipient, {
    x: RIGHT - width(recipient, semibold, 7.5) - recipient.length * 0.6,
    y: y + 2, size: 7.5, font: semibold, color: MUTED, spacing: 0.6,
  });
  page.drawImage(logo, { x: RIGHT - 82, y: y - 93, width: 82, height: 82 });

  y -= 24;
  draw(page, seller.name, { x: LEFT, y, size: 14, font: bold });
  y -= 15;
  const labelled = (label, value, x = LEFT) => {
    draw(page, label, { x, y, size: 8.8, font: semibold, color: MUTED });
    const start = x + width(label, semibold, 8.8) + 3;
    draw(page, value, { x: start, y, size: 9.2 });
    return start + width(value, regular, 9.2);
  };
  if (seller.gstin) {
    draw(page, "GSTIN", { x: LEFT, y, size: 8.8, font: semibold, color: MUTED });
    draw(page, seller.gstin, { x: LEFT + width("GSTIN", semibold, 8.8) + 3, y, size: 9.5, font: semibold });
    y -= 12;
  }
  for (const line of seller.addressLines || []) {
    draw(page, line, { x: LEFT, y, size: 9.2 });
    y -= 11.8;
  }
  if (seller.mobile) {
    labelled("Mobile", seller.mobile);
    y -= 11.8;
  }
  if (seller.email) {
    labelled("Email", seller.email);
    y -= 11.8;
  }
  if (seller.website) {
    labelled("Website", seller.website);
    y -= 11.8;
  }

  y -= 9;
  const middle = 206;
  draw(page, "Invoice #:", { x: LEFT, y, size: 9, font: semibold, color: MUTED });
  draw(page, data.number, { x: LEFT + width("Invoice #: ", semibold, 9), y, size: 9.6, font: bold });
  draw(page, "Invoice Date:", { x: middle, y, size: 9, font: semibold, color: MUTED });
  draw(page, formatDate(data.date), { x: middle + width("Invoice Date: ", semibold, 9), y, size: 9.6, font: bold });

  y -= 20;
  draw(page, "Customer Details:", { x: LEFT, y, size: 9, font: semibold, color: MUTED });
  draw(page, "Billing Address:", { x: middle, y, size: 9, font: semibold, color: MUTED });
  let leftY = y - 14;
  for (const line of wrap(data.customer.name, bold, 9.4, middle - LEFT - 14)) {
    draw(page, line, { x: LEFT, y: leftY, size: 9.4, font: bold });
    leftY -= 12.5;
  }
  draw(page, `Ph: ${data.customer.phone}`, { x: LEFT, y: leftY, size: 9.2 });
  leftY -= 29;
  draw(page, "Place of Supply:", { x: LEFT, y: leftY, size: 9, font: semibold, color: MUTED });
  leftY -= 12.5;
  draw(page, data.customer.placeOfSupply, { x: LEFT, y: leftY, size: 9.2, font: bold });
  let addressY = y - 14;
  for (const block of data.customer.addressLines) {
    for (const line of wrap(block, regular, 9.2, RIGHT - middle - 90)) {
      draw(page, line, { x: middle, y: addressY, size: 9.2 });
      addressY -= 12.5;
    }
  }
  y = Math.min(leftY, addressY + 12.5) - 16;

  const col = { index: LEFT + 5, item: LEFT + 28, rate: 290, qty: 359, taxable: 428, tax: 503, amount: RIGHT - 5 };
  const itemHeader = () => {
    page.drawRectangle({ x: LEFT, y: y - 16, width: RIGHT - LEFT, height: 16, color: HEAD_FILL });
    drawLine(page, y);
    drawLine(page, y - 16);
    const head = { y: y - 11, size: 8.2, font: semibold };
    draw(page, "#", { ...head, x: col.index });
    draw(page, "Item", { ...head, x: col.item });
    draw(page, "Rate / Item", { ...head, x: col.rate, align: "right" });
    draw(page, "Qty", { ...head, x: col.qty, align: "right" });
    draw(page, "Taxable Value", { ...head, x: col.taxable, align: "right" });
    draw(page, "Tax Amount", { ...head, x: col.tax, align: "right" });
    draw(page, "Amount", { ...head, x: col.amount, align: "right" });
    y -= 16;
  };
  itemHeader();
  data.lines.forEach((line, index) => {
    const name = wrap(line.name.toUpperCase(), semibold, 9.2, 160);
    const height = name.length * 12 + 9;
    if (ensure(height)) itemHeader();
    const middleY = y - height / 2 - 3;
    name.forEach((text, row) =>
      draw(page, text, { x: col.item, y: y - 13 - row * 12, size: 9.2, font: semibold }),
    );
    const cell = { y: middleY, size: 9.2, align: "right" };
    draw(page, String(index + 1), { x: col.index, y: middleY, size: 9.2 });
    draw(page, money(line.rate), { ...cell, x: col.rate, font: semibold });
    draw(page, [line.quantity, line.unit].filter(Boolean).join(" "), { ...cell, x: col.qty });
    draw(page, money(line.taxable), { ...cell, x: col.taxable });
    draw(page, `${money(line.taxAmount)} (${percent(line.taxRate)})`, { ...cell, x: col.tax });
    draw(page, money(line.total), { ...cell, x: col.amount });
    y -= height;
    drawLine(page, y, { color: SOFT_LINE, thickness: 0.6 });
  });

  ensure(90);
  const rates = [...new Set(data.lines.map((line) => line.taxRate))];
  const rateLabel = (share) => (rates.length === 1 ? ` ${percent(rates[0] * share)}` : "");
  const totals = [
    ["Taxable Amount", data.taxable],
    ...(data.interState
      ? [[`IGST${rateLabel(1)}`, data.igst]]
      : [
          [`CGST${rateLabel(0.5)}`, data.cgst],
          [`SGST${rateLabel(0.5)}`, data.sgst],
        ]),
  ];
  y -= 10;
  for (const [label, value] of totals) {
    draw(page, label, { x: 453, y, size: 8.6, font: semibold, align: "right" });
    draw(page, rupees(value), { x: col.amount, y, size: 8.6, font: semibold, align: "right" });
    y -= 13;
  }
  drawLine(page, y + 7, { from: 418, color: SOFT_LINE });
  y -= 7;
  draw(page, "Total", { x: 453, y, size: 13, font: bold, align: "right" });
  draw(page, rupees(data.total), { x: col.amount, y, size: 13, font: bold, align: "right" });
  y -= 15;
  draw(page, `Total Items / Qty : ${data.lines.length} / ${data.totalQuantity}`, { x: col.index, y, size: 8, color: MUTED });
  const words = wrap(`Total amount (in words): ${amountInWords(data.total)}`, regular, 8.2, 380);
  words.forEach((text, row) =>
    draw(page, text, { x: col.amount, y: y - row * 11, size: 8.2, align: "right" }),
  );
  y -= (words.length - 1) * 11 + 6;
  drawLine(page, y);
  y -= 11;
  const paidX = col.amount - width("Amount Paid", semibold, 9.2);
  draw(page, "Amount Paid", { x: paidX, y, size: 9.2, font: semibold });
  page.drawCircle({ x: paidX - 9, y: y + 3.2, size: 5, color: GREEN });
  page.drawLine({ start: { x: paidX - 11.4, y: y + 3 }, end: { x: paidX - 9.6, y: y + 1.2 }, color: WHITE, thickness: 1.1 });
  page.drawLine({ start: { x: paidX - 9.6, y: y + 1.2 }, end: { x: paidX - 6.6, y: y + 5 }, color: WHITE, thickness: 1.1 });

  ensure(40 + data.taxGroups.length * 18);
  y -= 20;
  const taxColumns = data.interState
    ? [["Taxable Value", 230], ["Integrated Tax", 330], ["Amount", 420], ["Total Tax", col.amount]]
    : [["Taxable Value", 214], ["Central Tax", 286], ["Amount", 343], ["State Tax", 411], ["Amount", 478], ["Total Tax", col.amount]];
  const taxCells = (group) =>
    data.interState
      ? [money(group.taxable), group.taxRate == null ? "" : percent(group.taxRate), money(group.igst), money(group.taxAmount)]
      : [
          money(group.taxable),
          group.taxRate == null ? "" : percent(group.taxRate / 2),
          money(group.cgst),
          group.taxRate == null ? "" : percent(group.taxRate / 2),
          money(group.sgst),
          money(group.taxAmount),
        ];
  const taxRow = (first, cells) => {
    draw(page, first, { x: col.index, y, size: 8.2, font: semibold });
    cells.forEach((text, index) =>
      draw(page, text, { x: taxColumns[index][1], y, size: 8.2, font: semibold, align: "right" }),
    );
  };
  taxRow("HSN/SAC", taxColumns.map(([label]) => label));
  y -= 8;
  drawLine(page, y);
  for (const group of data.taxGroups) {
    y -= 12;
    taxRow(group.hsn, taxCells(group));
  }
  y -= 7;
  drawLine(page, y);
  y -= 12;
  taxRow("TOTAL", taxCells({ ...data, taxRate: null }));
  y -= 6;
  drawLine(page, y);

  ensure(120);
  y -= 24;
  const bank = seller.bank || {};
  const bankRows = [
    ["Bank:", bank.name],
    ["Account #:", bank.accountNumber],
    ["IFSC Code:", bank.ifsc],
    ["Branch:", bank.branch],
  ].filter(([, value]) => value);
  if (bankRows.length) {
    draw(page, "Bank Details:", { x: LEFT + 2, y, size: 9, font: semibold });
    bankRows.forEach(([label, value], index) => {
      const rowY = y - 15 - index * 14;
      draw(page, label, { x: LEFT + 2, y: rowY, size: 8.8 });
      draw(page, value, { x: 145, y: rowY, size: 8.8, font: semibold });
    });
  }
  const signRight = RIGHT - 12;
  draw(page, `For ${seller.name}`, { x: signRight, y: y - 9, size: 8.2, align: "right", color: MUTED });
  if (signature) {
    const box = signature.scaleToFit(132, 55);
    page.drawImage(signature, { x: signRight - box.width, y: y - 17 - box.height, ...box });
  }
  draw(page, "Authorized Signatory", { x: signRight, y: y - 88, size: 8.2, align: "right", color: MUTED });

  pages.forEach((entry, index) =>
    draw(entry, `Page ${index + 1} / ${pages.length}  •  This is a computer-generated invoice.`, {
      x: LEFT, y: 27, size: 8, font: semibold,
    }),
  );
}

/**
 * @param {object} input
 * @param {object[]} input.orders paid orders, each with an `orderNumber`
 * @param {object} [input.seller] overrides for DEFAULT_SELLER, plus `bank`
 * @param {{regular, semibold, bold, kannada, kannadaBold}} input.fonts TTF bytes
 * @param {Uint8Array} input.logo JPG bytes
 * @param {{bytes: Uint8Array, type: string}} [input.signature] JPG or PNG
 * @returns {Promise<Uint8Array>}
 */
export async function buildInvoicePdf({ orders, seller, fonts, logo, signature }) {
  const missing = orders.find((order) => !order.orderNumber);
  if (!orders.length || missing) {
    throw new Error("Only paid orders with an order number can have an invoice.");
  }

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const embedded = {};
  for (const [name, bytes] of Object.entries(fonts)) {
    // Subsetting Inter drops letters from the PDF, so only Kannada is subset.
    embedded[name] = await doc.embedFont(bytes, {
      subset: name.startsWith("kannada"),
    });
  }
  const logoImage = await doc.embedJpg(logo);
  let signatureImage = null;
  if (signature) {
    signatureImage =
      signature.type === "image/png"
        ? await doc.embedPng(signature.bytes)
        : await doc.embedJpg(signature.bytes);
  }

  const details = Object.fromEntries(
    Object.entries(seller || {}).filter(([, value]) => value != null && value !== ""),
  );
  for (const order of orders) {
    drawInvoice(doc, {
      order,
      seller: { ...DEFAULT_SELLER, ...details },
      fonts: embedded,
      writer: createWriter(embedded),
      logo: logoImage,
      signature: signatureImage,
    });
  }
  doc.setTitle(orders.length === 1 ? `Invoice ${orders[0].orderNumber}` : "Invoices");
  doc.setAuthor((seller || {}).name || DEFAULT_SELLER.name);
  return doc.save();
}
