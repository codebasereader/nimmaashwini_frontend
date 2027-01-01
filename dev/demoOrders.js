import { randomUUID } from "node:crypto";
import { getPhoneError, phoneKey } from "../src/lib/phone.js";
import { WHATSAPP_CHANNEL_URL } from "../src/lib/whatsappChannel.js";

/**
 * Demo version of the admin order, customer and invoice-number endpoints.
 * The real contract is docs/ORDER_ACTIONS_BACKEND.md
 */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const FIRST_NUMBER = 1001;
const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");

const isManual = (order) => Boolean(order.manual_entry);
const isUpi = (order) => order.paymentMethod === "upi_manual";
const isCancelled = (order) => order.status === "cancelled";
const isPaid = (order) => order.paymentStatus === "COMPLETED";
const sequenceOf = (number) => Number(/-(\d+)$/.exec(number || "")?.[1]) || 0;

function formatNumber(sequence) {
  const now = new Date();
  return `${MONTHS[now.getMonth()]}-${String(now.getFullYear()).slice(-2)}-${sequence}`;
}

/** Lowest number no order holds, so a cancelled or deleted one is used again. */
function nextSequence(data) {
  const taken = new Set(data.orders.map((order) => sequenceOf(order.orderNumber)));
  let sequence = data.startNumber || FIRST_NUMBER;
  while (taken.has(sequence)) sequence += 1;
  return sequence;
}

export function assignOrderNumber(order, data) {
  order.orderNumber = formatNumber(nextSequence(data));
  data.lastIssued = order.orderNumber;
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

  // Same wording as docs/INVOICE_AND_WHATSAPP_BACKEND.md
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
    "",
    "Please follow our official WhatsApp Channel to read the customer experiences and reviews (Customer Reviews) that we share every day. ❤️🙏",
    WHATSAPP_CHANNEL_URL,
    "",
    "Instagram: https://www.instagram.com/ashwininaturalproducts/",
  ].join("\n");
}

export function createConfirmation(order) {
  return {
    status: "DEMO",
    to: order.customer.contactNumber,
    sentAt: new Date().toISOString(),
    resendCount: 0,
    message: buildWhatsAppMessage(order),
    attachment: `Invoice_${order.orderNumber}.pdf`,
  };
}

const SAMPLE_CUSTOMERS = [
  ["Lakshmi Demo", "9876500001", "12, 3rd Cross, Jayanagar", "Bengaluru", "Karnataka", "560041"],
  ["Ramesh Demo", "9876500002", "8, Gandhi Nagar", "Mysuru", "Karnataka", "570001"],
  ["Divya Demo", "9876500003", "21, Anna Salai", "Chennai", "Tamil Nadu", "600002"],
  ["Suresh Demo", "9876500004", "5, Temple Road", "Hubballi", "Karnataka", "580020"],
];

/** Website orders to try the buttons on: two paid, one failed, one not finished. */
function addSamples(data) {
  const states = ["COMPLETED", "FAILED", "initiated", "COMPLETED"];
  SAMPLE_CUSTOMERS.forEach(([name, contactNumber, address, city, state, pincode], index) => {
    const at = new Date(Date.now() - (5 - index) * 60_000).toISOString();
    const order = {
      id: randomUUID(),
      orderNumber: null,
      status: states[index] === "COMPLETED" ? "completed" : "pending",
      paymentStatus: states[index],
      orderType: "domestic",
      currency: "INR",
      customer: { name, contactNumber, address, city, state, pincode, country: "India" },
      items: [
        {
          productId: "demo-oil",
          name: "Herbal Hair Oil",
          variantId: "200ml",
          variantLabel: "200 ml",
          quantity: index + 1,
          unitPrice: 850,
          lineTotal: 850 * (index + 1),
        },
      ],
      subtotal: 850 * (index + 1),
      totalAmount: 850 * (index + 1),
      createdAt: at,
      updatedAt: at,
    };
    if (isPaid(order)) {
      assignOrderNumber(order, data);
      order.paidAt = at;
      order.whatsappConfirmation = createConfirmation(order);
    }
    data.orders.unshift(order);
  });
  data.samplesAdded = true;
}

const includes = (value, query) =>
  String(value || "").toLowerCase().includes(query);

function paginate(rows, query) {
  const limit = Number(query.limit) || 20;
  const page = Number(query.page) || 1;
  const totalPages = Math.ceil(rows.length / limit);
  return {
    items: rows.slice((page - 1) * limit, page * limit),
    pagination: {
      total: rows.length,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

function changePhones(order, body) {
  const country = order.customer.country;
  const error =
    getPhoneError(body.contactNumber, { country }) ||
    getPhoneError(body.alternateNumber, { country, required: false });
  if (error) throw new HttpError(400, error);
  order.customer.contactNumber = body.contactNumber.trim();
  if (body.alternateNumber !== undefined) {
    order.customer.alternateNumber = body.alternateNumber.trim();
  }
}

export function createOrderHandlers(store) {
  const read = () => {
    const data = store.read();
    if (!data.samplesAdded) {
      addSamples(data);
      store.write(data);
    }
    return data;
  };
  const findIn = (data, id) => {
    const order = data.orders.find((entry) => entry.id === id);
    if (!order) throw new HttpError(404, "Order not found.");
    return order;
  };
  const update = (id, change) => {
    const data = read();
    const order = findIn(data, id);
    change(order, data);
    order.updatedAt = new Date().toISOString();
    store.write(data);
    return order;
  };

  const invoiceSettings = (data) => ({
    nextInvoiceNumber: formatNumber(nextSequence(data)),
    lastIssuedInvoiceNumber: data.lastIssued || null,
  });

  const customers = () => {
    const groups = new Map();
    for (const order of read().orders) {
      const key = phoneKey(order.customer.contactNumber);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(order);
    }
    return [...groups].map(([id, orders]) => {
      const { name, contactNumber, address, ...place } = orders[0].customer;
      const completed = orders.filter((order) => isPaid(order) && !isCancelled(order));
      return {
        id,
        name,
        phone: id,
        phoneDisplay: contactNumber,
        address: { line1: address, ...place },
        orderCount: orders.length,
        completedOrderCount: completed.length,
        totalSpent: completed.reduce((sum, order) => sum + order.totalAmount, 0),
        lastOrderAt: orders[0].createdAt,
        orders: orders.map((order) => ({
          id: order.id,
          orderNumber: order.orderNumber,
          orderDate: order.orderDate || order.createdAt,
          status: order.status,
          paymentStatus: order.paymentStatus,
          placeOfSupply: order.customer.state,
          totalAmount: order.totalAmount,
        })),
        products: Object.values(
          completed
            .flatMap((order) => order.items)
            .reduce((all, item) => {
              const row = (all[item.name] ||= {
                id: item.name,
                productName: item.name,
                orderCount: 0,
                totalQuantity: 0,
                totalValue: 0,
              });
              row.orderCount += 1;
              row.totalQuantity += Number(item.quantity) || 0;
              row.totalValue += Number(item.lineTotal) || 0;
              return all;
            }, {}),
        ),
      };
    });
  };
  const findCustomer = (id) => {
    const customer = customers().find((entry) => entry.id === id);
    if (!customer) throw new HttpError(404, "Customer not found.");
    return customer;
  };

  return {
    list(query) {
      const search = String(query.search || "").trim().toLowerCase();
      const day = (order) =>
        order.orderDate ||
        new Date(order.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      // UPI orders have their own page.
      const rows = read().orders.filter(
        (order) =>
          !isUpi(order) &&
          (!query.status || order.status === query.status) &&
          (!query.paymentStatus || order.paymentStatus === query.paymentStatus) &&
          (!query.fromDate || day(order) >= query.fromDate) &&
          (!query.toDate || day(order) <= query.toDate) &&
          (!search ||
            [
              order.orderNumber,
              order.cancelledOrderNumber,
              order.customer.name,
              order.customer.contactNumber,
              order.customer.city,
            ].some((value) => includes(value, search))),
      );
      return paginate(rows, query);
    },

    detail: (id) => findIn(read(), id),

    createManual(body) {
      if (!body.customer?.name || !body.items?.length) {
        throw new HttpError(400, "Customer details and items are required.");
      }
      const data = read();
      const now = new Date().toISOString();
      const order = {
        ...body,
        id: randomUUID(),
        status: "completed",
        paymentStatus: "COMPLETED",
        manual_entry: true,
        paidAt: now,
        createdAt: now,
        updatedAt: now,
      };
      assignOrderNumber(order, data);
      order.whatsappConfirmation = createConfirmation(order);
      data.orders.unshift(order);
      store.write(data);
      return order;
    },

    setStatus: (id, { status }) =>
      update(id, (order, data) => {
        if (!["pending", "completed", "cancelled"].includes(status)) {
          throw new HttpError(400, "Choose a valid status.");
        }
        if (status === "cancelled") {
          if (isCancelled(order)) {
            throw new HttpError(409, "This order is already cancelled.");
          }
          if (order.orderNumber) order.cancelledOrderNumber = order.orderNumber;
          order.orderNumber = null;
          order.cancelledAt = new Date().toISOString();
        } else {
          if (isUpi(order)) {
            throw new HttpError(409, "Use UPI Payments to change this order.");
          }
          // Its old number may belong to someone else by now.
          if (isCancelled(order) && isPaid(order)) assignOrderNumber(order, data);
        }
        order.status = status;
      }),

    setPhone: (id, body) => update(id, (order) => changePhones(order, body)),

    resend(id) {
      const order = update(id, (current) => {
        if (isCancelled(current) || !current.orderNumber) {
          throw new HttpError(409, "Only paid orders that aren't cancelled get this message.");
        }
        const previous = current.whatsappConfirmation;
        current.whatsappConfirmation = {
          ...createConfirmation(current),
          sentAt: previous?.sentAt,
          resendCount: (previous?.resendCount || 0) + 1,
          lastResendAt: new Date().toISOString(),
        };
      });
      return order.whatsappConfirmation;
    },

    remove(id) {
      const data = read();
      const order = findIn(data, id);
      if (!isManual(order)) {
        throw new HttpError(409, "Only manually added orders can be deleted. Cancel this one instead.");
      }
      data.orders = data.orders.filter((entry) => entry !== order);
      store.write(data);
      return { id };
    },

    listCustomers(query) {
      const search = String(query.search || "").trim().toLowerCase();
      return paginate(
        customers().filter(
          (row) => !search || includes(row.name, search) || includes(row.phoneDisplay, search),
        ),
        query,
      );
    },

    customer: findCustomer,

    setCustomerPhone(id, body) {
      findCustomer(id);
      const next = phoneKey(body.contactNumber);
      const owner = customers().find((row) => row.id === next && row.id !== id);
      if (owner) {
        throw new HttpError(409, `This number already belongs to ${owner.name}.`);
      }
      const data = read();
      for (const order of data.orders) {
        if (phoneKey(order.customer.contactNumber) === id) {
          changePhones(order, { contactNumber: body.contactNumber || "" });
        }
      }
      store.write(data);
      return findCustomer(next);
    },

    invoiceSettings: () => invoiceSettings(read()),

    saveInvoiceSettings(body) {
      const data = read();
      const sequence = sequenceOf(body.nextInvoiceNumber);
      if (!sequence) throw new HttpError(400, "Enter a valid invoice number.");
      if (data.orders.some((order) => sequenceOf(order.orderNumber) === sequence)) {
        throw new HttpError(409, "An order already has this number.");
      }
      data.startNumber = sequence;
      store.write(data);
      return invoiceSettings(data);
    },
  };
}

/** Real people with the product open now, and how many opened it today (IST). */
export function createViewerCounter() {
  const ACTIVE_MS = 70_000;
  const products = new Map();
  return (slug, visitorId) => {
    if (!visitorId) throw new HttpError(400, "visitorId is required.");
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    if (products.get(slug)?.day !== day) products.set(slug, { day, seen: new Map() });
    const { seen } = products.get(slug);
    seen.set(visitorId, Date.now());
    const now = [...seen.values()].filter((at) => Date.now() - at < ACTIVE_MS).length;
    return { now, today: seen.size };
  };
}
