import { Buffer } from "node:buffer";
import { randomInt, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  assignOrderNumber,
  createConfirmation,
  createOrderHandlers,
  createViewerCounter,
  HttpError,
} from "./demoOrders.js";

/**
 * Stand-in backend for the UPI payment demo. Runs only inside `npm run dev` and
 * keeps everything in .upi-demo/ (delete that folder to start fresh). It never
 * contacts the real API, issues real invoice numbers or sends WhatsApp messages.
 * The contract is docs/UPI_PAYMENT_BACKEND.md.
 */
const BASE = "/demo-api";
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const REFERENCE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const IMAGE_PATTERN = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const UPI_ID_PATTERN = /^[\w.-]{2,}@[a-z][a-z0-9]+$/i;
const DEFAULT_SETTINGS = {
  // "@example" is not a real UPI handle, so nobody can pay it.
  upiId: "demo-only@example",
  upiName: "ASHWINI NATURAL PRODUCTS",
  qrImage: "",
  invoice: {
    signatureImage: "",
    bank: { name: "", accountNumber: "", ifsc: "", branch: "" },
  },
};


function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) chunks.push(chunk);
    });
    req.on("error", reject);
    req.on("end", () => {
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, "The picture is too large."));
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new HttpError(400, "Invalid request."));
      }
    });
  });
}

function createStore(directory) {
  const file = path.join(directory, "orders.json");
  const settingsFile = path.join(directory, "settings.json");

  return {
    read() {
      if (!fs.existsSync(file)) return { orders: [] };
      return JSON.parse(fs.readFileSync(file, "utf8"));
    },
    write(data) {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data, null, 2));
    },
    readSettings() {
      if (!fs.existsSync(settingsFile)) return DEFAULT_SETTINGS;
      return JSON.parse(fs.readFileSync(settingsFile, "utf8"));
    },
    writeSettings(settings) {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
    },
  };
}

function maskPhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? `******${digits.slice(-4)}` : "";
}

function maskText(value) {
  return value ? `${String(value).slice(0, 4)}****` : "";
}

/** What the customer's page may see: no full phone number or address. */
function toPublicOrder(order) {
  return {
    ...order,
    customer: {
      ...order.customer,
      contactNumber: maskPhone(order.customer?.contactNumber),
      alternateNumber: maskPhone(order.customer?.alternateNumber),
      address: maskText(order.customer?.address),
      landmark: maskText(order.customer?.landmark),
    },
    whatsappConfirmation: undefined,
    confirmedBy: undefined,
  };
}

function createReference(orders) {
  for (;;) {
    const code = Array.from(
      { length: 6 },
      () => REFERENCE_CHARS[randomInt(REFERENCE_CHARS.length)],
    ).join("");
    const reference = `NA${code}`;
    if (!orders.some((order) => order.reference === reference)) return reference;
  }
}

function assertOpen(order) {
  if (["confirmed", "cancelled"].includes(order.status)) {
    throw new HttpError(409, `This order is already ${order.status}.`);
  }
}

function createHandlers(store) {
  const update = (id, change) => {
    const data = store.read();
    const order = data.orders.find((entry) => entry.id === id);
    if (!order) throw new HttpError(404, "Order not found.");
    change(order, data);
    order.updatedAt = new Date().toISOString();
    store.write(data);
    return order;
  };

  const find = (id) => {
    const order = store.read().orders.find((entry) => entry.id === id);
    if (!order) throw new HttpError(404, "Order not found.");
    return order;
  };

  return {
    create(body) {
      if (!body.customer?.name || !body.items?.length) {
        throw new HttpError(400, "Customer details and items are required.");
      }
      const data = store.read();
      const now = new Date().toISOString();
      const totalAmount = body.items.reduce(
        (sum, item) =>
          sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0),
        0,
      );
      const order = {
        ...body,
        id: randomUUID(),
        reference: createReference(data.orders),
        orderNumber: null,
        status: "awaiting_payment",
        paymentStatus: "initiated",
        paymentMethod: "upi_manual",
        proofMethod: null,
        rejectionReason: "",
        subtotal: totalAmount,
        totalAmount,
        createdAt: now,
        updatedAt: now,
      };
      data.orders.unshift(order);
      store.write(data);
      return toPublicOrder(order);
    },

    get: (id) => toPublicOrder(find(id)),

    /** The customer opened WhatsApp to send the payment screenshot there. */
    markProofSent(id) {
      const order = update(id, (current) => {
        assertOpen(current);
        current.proofMethod = "whatsapp";
        current.status = "under_review";
        current.rejectionReason = "";
        current.proofSubmittedAt = new Date().toISOString();
      });
      return toPublicOrder(order);
    },

    // The same file also holds website and manual orders.
    list: () => ({
      items: store
        .read()
        .orders.filter((order) => order.paymentMethod === "upi_manual"),
    }),

    detail: find,

    publicSettings() {
      const { upiId, upiName, qrImage } = store.readSettings();
      return { upiId, upiName, qrImage };
    },

    settings: () => store.readSettings(),

    saveSettings(body) {
      const text = (value) => String(value || "").trim();
      const image = (value) => {
        if (value && !IMAGE_PATTERN.test(value)) {
          throw new HttpError(400, "Upload a JPG or PNG picture.");
        }
        return value || "";
      };
      const upiId = text(body.upiId);
      if (!UPI_ID_PATTERN.test(upiId)) {
        throw new HttpError(400, "Enter a valid UPI ID, like name@bank.");
      }
      if (!text(body.upiName)) {
        throw new HttpError(400, "Enter the name shown in the UPI app.");
      }
      const bank = body.invoice?.bank || {};
      const settings = {
        upiId,
        upiName: text(body.upiName),
        qrImage: image(body.qrImage),
        invoice: {
          signatureImage: image(body.invoice?.signatureImage),
          bank: {
            name: text(bank.name),
            accountNumber: text(bank.accountNumber),
            ifsc: text(bank.ifsc).toUpperCase(),
            branch: text(bank.branch),
          },
        },
      };
      store.writeSettings(settings);
      return settings;
    },

    confirm(id) {
      const order = update(id, (current, data) => {
        assertOpen(current);
        current.status = "confirmed";
        current.paymentStatus = "COMPLETED";
        assignOrderNumber(current, data);
        current.paidAt = new Date().toISOString();
        current.rejectionReason = "";
        current.whatsappConfirmation = createConfirmation(current);
      });
      return order;
    },

    reject(id, body) {
      const reason = String(body.reason || "").trim();
      if (!reason) throw new HttpError(400, "Enter a reason.");
      const order = update(id, (current) => {
        assertOpen(current);
        current.status = "rejected";
        current.rejectionReason = reason;
      });
      return order;
    },
  };
}

function routeOrders(orders, method, pathname, body, query) {
  const [, resource, id, action] =
    pathname.match(
      /^\/admin\/(orders|customers|invoice-settings)(?:\/([\w-]+))?(?:\/([\w/-]+))?$/,
    ) || [];
  switch (`${method} ${resource}${id ? "/:id" : ""}${action ? `/${action}` : ""}`) {
    case "GET orders":
      return orders.list(query);
    case "POST orders":
      return orders.createManual(body);
    case "GET orders/:id":
      return orders.detail(id);
    case "DELETE orders/:id":
      return orders.remove(id);
    case "PUT orders/:id/status":
      return orders.setStatus(id, body);
    case "PUT orders/:id/phone":
      return orders.setPhone(id, body);
    case "POST orders/:id/whatsapp-confirmation/resend":
      return orders.resend(id);
    case "GET customers":
      return orders.listCustomers(query);
    case "GET customers/:id":
      return orders.customer(id);
    case "PUT customers/:id/phone":
      return orders.setCustomerPhone(id, body);
    case "GET invoice-settings":
      return orders.invoiceSettings();
    case "PUT invoice-settings":
      return orders.saveInvoiceSettings(body);
    default:
      throw new HttpError(404, "Not found.");
  }
}

function route(handlers, method, pathname, body) {
  const admin = pathname.startsWith("/admin/");
  if (pathname === "/payment-settings" && method === "GET") {
    return handlers.publicSettings();
  }
  if (pathname === "/admin/payment-settings") {
    if (method === "GET") return handlers.settings();
    if (method === "PUT") return handlers.saveSettings(body);
  }
  const [, id, action] =
    pathname.match(/^(?:\/admin)?\/upi-orders(?:\/([\w-]+))?(?:\/(\w+))?$/) ||
    [];
  const key = `${method} ${admin ? "admin" : "public"} ${id ? "one" : "all"} ${action || ""}`.trim();

  switch (key) {
    case "POST public all":
      return handlers.create(body);
    case "GET public one":
      return handlers.get(id);
    case "POST public one proof":
      return handlers.markProofSent(id);
    case "GET admin all":
      return handlers.list();
    case "GET admin one":
      return handlers.detail(id);
    case "POST admin one confirm":
      return handlers.confirm(id);
    case "POST admin one reject":
      return handlers.reject(id, body);
    default:
      throw new HttpError(404, "Not found.");
  }
}

export default function upiDemoServer() {
  return {
    name: "upi-demo-server",
    apply: "serve",
    configureServer(server) {
      const store = createStore(path.join(server.config.root, ".upi-demo"));
      const handlers = createHandlers(store);
      const orders = createOrderHandlers(store);
      const countViewer = createViewerCounter();

      server.middlewares.use(BASE, async (req, res) => {
        let status = 200;
        let payload;
        try {
          const { pathname, searchParams } = new URL(req.url, "http://localhost");
          const body = ["POST", "PUT"].includes(req.method) ? await readBody(req) : {};
          if (pathname.startsWith("/admin/") && !req.headers.authorization) {
            throw new HttpError(401, "Please log in.");
          }
          const [, slug] = pathname.match(/^\/product-viewers\/([\w-]+)$/) || [];
          let data;
          if (slug && req.method === "POST") {
            data = countViewer(slug, body.visitorId);
          } else if (/^\/admin\/(orders|customers|invoice-settings)/.test(pathname)) {
            const query = Object.fromEntries(searchParams);
            data = routeOrders(orders, req.method, pathname, body, query);
          } else {
            data = route(handlers, req.method, pathname, body);
          }
          payload = { success: true, data };
        } catch (error) {
          status = error.status || 500;
          payload = { success: false, message: error.message };
        }
        res.statusCode = status;
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify(payload));
      });
    },
  };
}
