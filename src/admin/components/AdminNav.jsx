import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  Database,
  FileSpreadsheet,
  IndianRupee,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Package,
  Receipt,
  Users,
} from "lucide-react";
import { logout } from "../../store/slices/authSlice";
import { loadUpiOrders } from "../../store/slices/upiOrdersSlice";
import { iconProps } from "../../lib/icons";
import { UPI_ENABLED } from "../../lib/upiPayment";

const SIDEBAR_KEY = "ashwini_admin_sidebar_collapsed";

export const SIDEBAR_EXPANDED_W = "w-56 sm:w-64";
export const SIDEBAR_COLLAPSED_W = "w-16";
// On phones the open menu lies over the page instead of squeezing it.
export const CONTENT_EXPANDED_PL = "pl-16 sm:pl-64";
export const CONTENT_COLLAPSED_PL = "pl-16";

/** Admin nav, grouped under headings. Items may include `children` for submenus. */
const ADMIN_NAV_SECTIONS = [
  {
    id: "business",
    heading: "Business",
    items: [
      {
        id: "insights",
        label: "Insights",
        color: "text-violet-700 bg-violet-100",
        to: "/admin/insights",
        icon: LayoutDashboard,
      },
      {
        id: "orders",
        label: "Orders",
        color: "text-sky-700 bg-sky-100",
        to: "/admin/orders",
        icon: ClipboardList,
      },
      ...(UPI_ENABLED
        ? [
            {
              id: "upi-payments",
              label: "UPI Payments",
              color: "text-emerald-700 bg-emerald-100",
              to: "/admin/upi-payments",
              icon: IndianRupee,
            },
          ]
        : []),
      {
        id: "expenses",
        label: "Expenses",
        color: "text-rose-700 bg-rose-100",
        to: "/admin/expenses",
        icon: Receipt,
      },
    ],
  },
  {
    id: "store",
    heading: "Store",
    items: [
      {
        id: "catalog-products",
        label: "Catalog",
        color: "text-amber-800 bg-amber-100",
        to: "/admin/products",
        icon: Package,
      },
      {
        id: "categories",
        label: "Categories",
        color: "text-teal-700 bg-teal-100",
        to: "/admin/categories",
        icon: LayoutList,
      },
    ],
  },
  {
    id: "customers",
    heading: "Customers",
    items: [
      {
        id: "customers",
        label: "Customer Data",
        color: "text-pink-700 bg-pink-100",
        to: "/admin/customers",
        icon: Users,
      },
    ],
  },
  {
    id: "setup",
    heading: "Setup & Tax",
    items: [
      {
        id: "master-data",
        label: "Master Data",
        color: "text-indigo-700 bg-indigo-100",
        icon: Database,
        children: [
          {
            id: "vendors",
            label: "Vendors",
            to: "/admin/vendors",
          },
          // {
          //   id: "master-products",
          //   label: "Products",
          //   to: "/admin/master-products",
          // },
          {
            id: "expense-categories",
            label: "Expense Categories",
            to: "/admin/expense-categories",
          },
          {
            id: "users",
            label: "Users",
            to: "/admin/users",
          },
          {
            id: "invoice-number",
            label: "Invoice Number",
            to: "/admin/invoice-number",
          },
          ...(UPI_ENABLED
            ? [
                {
                  id: "payment-settings",
                  label: "Payment & Invoice",
                  to: "/admin/payment-settings",
                },
              ]
            : []),
        ],
      },
      {
        id: "gstr1",
        label: "GSTR-1 Filing",
        color: "text-orange-800 bg-orange-100",
        to: "/admin/gstr1",
        icon: FileSpreadsheet,
      },
    ],
  },
];

const isPhone = () => window.matchMedia("(max-width: 639px)").matches;

export function useAdminSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    if (isPhone()) return true;
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isPhone()) return;
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const toggle = () => setCollapsed((value) => !value);

  const closeOnPhone = () => {
    if (isPhone()) setCollapsed(true);
  };

  return { collapsed, toggle, closeOnPhone };
}

function sideNavLinkClass(isActive, collapsed, nested = false) {
  return `flex items-center rounded-lg py-2 text-[0.8rem] leading-snug font-semibold transition-colors ${
    collapsed ? "justify-center px-2" : nested ? "gap-2 pl-14 pr-3" : "gap-3 px-3"
  } ${
    isActive
      ? "bg-olive-800 text-white"
      : "text-brown-700 hover:bg-olive-100 hover:text-olive-800"
  }`;
}

function parentButtonClass(active, collapsed) {
  return `flex w-full items-center rounded-lg py-2 text-[0.8rem] leading-snug font-semibold transition-colors ${
    collapsed ? "justify-center px-2" : "gap-3 px-3"
  } ${
    active
      ? "bg-olive-100 text-olive-800"
      : "text-brown-700 hover:bg-olive-100 hover:text-olive-800"
  }`;
}

function NavIcon({ icon: Icon, color }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${color}`}
    >
      <Icon {...iconProps(18)} />
    </span>
  );
}

function NavParentItem({ item, collapsed }) {
  const location = useLocation();
  const childPaths = useMemo(
    () => item.children.map((child) => child.to),
    [item.children],
  );
  const childActive = childPaths.some((path) =>
    location.pathname.startsWith(path),
  );
  const [open, setOpen] = useState(childActive);
  const Icon = item.icon;

  useEffect(() => {
    if (childActive) setOpen(true);
  }, [childActive]);

  if (collapsed) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          title={item.label}
          onClick={() => setOpen((value) => !value)}
          className={parentButtonClass(childActive, true)}
          aria-expanded={open}
        >
          <NavIcon icon={Icon} color={item.color} />
        </button>
        {open &&
          item.children.map((child) => (
            <NavLink
              key={child.id}
              to={child.to}
              title={child.label}
              className={({ isActive }) => sideNavLinkClass(isActive, true)}
            >
              <span className="sr-only">{child.label}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
            </NavLink>
          ))}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={parentButtonClass(childActive, false)}
        aria-expanded={open}
      >
        <NavIcon icon={Icon} color={item.color} />
        <span className="min-w-0 flex-1 text-left break-words">{item.label}</span>
        <ChevronDown
          {...iconProps(14)}
          className={`shrink-0 text-brown-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="mt-1 space-y-0.5">
          {item.children.map((child) => (
            <NavLink
              key={child.id}
              to={child.to}
              className={({ isActive }) =>
                sideNavLinkClass(isActive, false, true)
              }
            >
              <span className="min-w-0 break-words">{child.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminSidebar({ collapsed, onToggle, onNavigate }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const badges = {
    "upi-payments": useSelector(
      (state) =>
        state.upiOrders.items.filter((item) => item.status === "under_review")
          .length,
    ),
  };

  useEffect(() => {
    if (UPI_ENABLED) dispatch(loadUpiOrders());
  }, [dispatch]);

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login", { replace: true });
  };

  return (
    <aside
      onClick={(event) => {
        if (event.target.closest("a")) onNavigate();
      }}
      className={`fixed inset-y-0 left-0 z-[var(--z-sticky)] flex flex-col border-r border-cream-300 bg-cream-50 transition-[width] duration-200 ease-out ${
        collapsed ? SIDEBAR_COLLAPSED_W : SIDEBAR_EXPANDED_W
      }`}
      aria-label="Admin navigation"
      aria-expanded={!collapsed}
    >
      <div
        className={`flex items-center border-b border-cream-300 py-4 ${
          collapsed ? "flex-col gap-3 px-2" : "justify-between gap-2 px-3"
        }`}
      >
        <div
          className={`flex min-w-0 items-center ${collapsed ? "justify-center" : "gap-3"}`}
        >
          <img
            src="/anp_logo_sm.webp"
            alt="Nimma Ashwini"
            className="h-9 w-auto shrink-0 object-contain"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-display text-lg leading-tight text-brown-900">
                Admin
              </p>
              <p className="truncate text-[0.62rem] font-semibold tracking-[0.14em] text-olive-700 uppercase">
                Panel
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggle}
          className="focus-ring flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-brown-600 transition-colors hover:bg-cream-200 hover:text-olive-800"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft
            {...iconProps(16)}
            className={`transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      <nav
        className={`flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-4 ${
          collapsed ? "px-2" : "px-3"
        }`}
        aria-label="Admin sections"
      >
        {ADMIN_NAV_SECTIONS.map((section, index) => (
          <div
            key={section.id}
            role="group"
            aria-label={section.heading}
            className={`flex flex-col gap-1 ${
              index === 0
                ? ""
                : collapsed
                  ? "mt-2 border-t border-cream-300 pt-3"
                  : "mt-4"
            }`}
          >
            {!collapsed && (
              <p className="px-3 pb-1 text-[0.62rem] font-semibold tracking-[0.14em] text-olive-700 uppercase">
                {section.heading}
              </p>
            )}
            {section.items.map((item) => {
              if (item.children?.length) {
                return (
                  <NavParentItem
                    key={item.id}
                    item={item}
                    collapsed={collapsed}
                  />
                );
              }

              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) => sideNavLinkClass(isActive, collapsed)}
                >
                  {({ isActive }) => (
                    <>
                      <NavIcon
                        icon={Icon}
                        color={isActive ? "bg-white/20 text-white" : item.color}
                      />
                      {!collapsed && (
                        <span className="min-w-0 break-words">{item.label}</span>
                      )}
                      {!collapsed && badges[item.id] > 0 && (
                        <span
                          aria-label={`${badges[item.id]} to verify`}
                          className="ml-auto shrink-0 rounded-full bg-rose-600 px-2 py-0.5 text-[0.62rem] tracking-normal text-white"
                        >
                          {badges[item.id]}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div
        className={`border-t border-cream-300 py-4 ${collapsed ? "px-2" : "px-4"}`}
      >
        {!collapsed && user && (
          <p className="mb-3 text-body-sm break-words text-brown-600">
            {user.name || user.email}
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          className={`focus-ring inline-flex items-center justify-center gap-2 rounded-sm border border-rose-300 bg-rose-50 text-[0.68rem] font-semibold tracking-[0.12em] text-rose-700 uppercase transition-colors hover:bg-rose-100 ${
            collapsed ? "h-10 w-full px-0" : "w-full px-3 py-2"
          }`}
        >
          <LogOut {...iconProps(18)} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
