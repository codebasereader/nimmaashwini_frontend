import { Buffer } from "node:buffer";
import { randomInt, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Stand-in backend for the UPI payment demo. Runs only inside `npm run dev` and
 * keeps everything in .upi-demo/ (delete that folder to start fresh). It never
 * contacts the real API, issues real invoice numbers or sends WhatsApp messages.
 * The contract is docs/UPI_PAYMENT_BACKEND.md.
 */
const BASE = "/demo-api";
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const REFERENCE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const SCREENSHOT_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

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
        reject(new HttpError(413, "The screenshot is too large."));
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
  const screenshotFile = (id) => path.join(directory, `${id}.txt`);

  return {
    read() {
      if (!fs.existsSync(file)) return { nextNumber: 1001, orders: [] };
      return JSON.parse(fs.readFileSync(file, "utf8"));
    },
    write(data) {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(data, null, 2));
    },
    saveScreenshot(id, dataUrl) {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(screenshotFile(id), dataUrl);
    },
    readScreenshot(id) {
      const target = screenshotFile(id);
      return fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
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

/** What the customer's page may see: no full phone number, address or screenshot. */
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

function buildWhatsAppMessage(order) {
  const customer = order.customer;
  const items = order.items
    .map(
      (item) =>
        `${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ""} × ${item.quantity}`,
    )
    .join(", ");
  const address = [
    customer.address,
    customer.landmark,
    customer.city,
    `${customer.state} - ${customer.pincode}`,
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/\s+/g, " ");

  // Same wording as the approved template in docs/WHATSAPP_ORDER_CONFIRMATION_SCHEMA.md
  return [
    `Hello ${customer.name}, your order is confirmed! 🎉`,
    "",
    "Thank you for shopping with Ashwini Natural Products. Here is your order summary:",
    "",
    `Order No: ${order.orderNumber}`,
    `Items: ${items}`,
    `Amount Paid: ₹${order.totalAmount.toLocaleString("en-IN")}`,
    `Delivery Address: ${address}`,
    "Expected Delivery: 5–7 working days",
    "",
    "Our team is carefully packing your products. Please keep your phone reachable for the delivery partner's call.",
    "",
    "For any help, contact us on whatsapp : +91 6363250586.",
  ].join("\n");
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

  const withScreenshot = (order) => ({
    ...order,
    screenshot: store.readScreenshot(order.id),
  });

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
        utr: "",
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

    submitProof(id, body) {
      const viaUpload = body.method === "upload";
      if (!viaUpload && body.method !== "whatsapp") {
        throw new HttpError(400, "Choose how to send the screenshot.");
      }
      if (viaUpload && !SCREENSHOT_PATTERN.test(body.screenshot || "")) {
        throw new HttpError(400, "Upload a JPG, PNG or WebP screenshot.");
      }
      if (body.utr && !/^\d{12}$/.test(body.utr)) {
        throw new HttpError(400, "The UPI transaction ID must have 12 digits.");
      }
      const order = update(id, (current) => {
        if (current.status === "confirmed") {
          throw new HttpError(409, "This payment is already confirmed.");
        }
        // Opening WhatsApp after uploading must not hide the uploaded picture.
        if (viaUpload || !current.proofMethod) current.proofMethod = body.method;
        if (body.utr) current.utr = body.utr;
        current.status = "under_review";
        current.rejectionReason = "";
        current.proofSubmittedAt = new Date().toISOString();
        if (viaUpload) store.saveScreenshot(id, body.screenshot);
      });
      return toPublicOrder(order);
    },

    list: () => ({ items: store.read().orders }),

    detail: (id) => withScreenshot(find(id)),

    confirm(id) {
      const order = update(id, (current, data) => {
        if (current.status === "confirmed") {
          throw new HttpError(409, "This payment is already confirmed.");
        }
        current.status = "confirmed";
        current.paymentStatus = "COMPLETED";
        current.orderNumber = `DEMO-${data.nextNumber}`;
        current.paidAt = new Date().toISOString();
        current.rejectionReason = "";
        data.nextNumber += 1;
        current.whatsappConfirmation = {
          status: "DEMO",
          message: buildWhatsAppMessage(current),
        };
      });
      return withScreenshot(order);
    },

    reject(id, body) {
      const reason = String(body.reason || "").trim();
      if (!reason) throw new HttpError(400, "Enter a reason.");
      const order = update(id, (current) => {
        if (current.status === "confirmed") {
          throw new HttpError(409, "This payment is already confirmed.");
        }
        current.status = "rejected";
        current.rejectionReason = reason;
      });
      return withScreenshot(order);
    },
  };
}

function route(handlers, method, pathname, body) {
  const admin = pathname.startsWith("/admin/");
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
      return handlers.submitProof(id, body);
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
      const handlers = createHandlers(
        createStore(path.join(server.config.root, ".upi-demo")),
      );

      server.middlewares.use(BASE, async (req, res) => {
        let status = 200;
        let payload;
        try {
          const { pathname } = new URL(req.url, "http://localhost");
          const body = req.method === "POST" ? await readBody(req) : {};
          if (pathname.startsWith("/admin/") && !req.headers.authorization) {
            throw new HttpError(401, "Please log in.");
          }
          payload = {
            success: true,
            data: route(handlers, req.method, pathname, body),
          };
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
