import { lazy, Suspense, useCallback, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./admin/components/ProtectedRoute";
import AppLayout from "./components/layout/AppLayout";
import ScrollToTop from "./components/ScrollToTop";
import LogoLoader from "./components/sections/logoloader";
import useDocumentVisibilityTitle from "./hooks/useDocumentVisibilityTitle";
import HomePage from "./pages/HomePage";
import LegalPage from "./pages/LegalPage";
import ProductPage from "./pages/ProductPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import PaymentResultPage from "./pages/PaymentResultPage";
import NotFoundPage from "./pages/NotFoundPage";
import { UPI_ENABLED } from "./lib/upiPayment";

// Admin code is split out so shoppers never download it.
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const CategoriesPage = lazy(() => import("./admin/pages/categories/CategoriesPage"));
const ExpensesPage = lazy(() => import("./admin/pages/expenses/ExpensesPage"));
const ExpenseCategoriesPage = lazy(() => import("./admin/pages/expenses/ExpenseCategoriesPage"));
const Gstr1Page = lazy(() => import("./admin/pages/gst/Gstr1Page"));
const InsightsPage = lazy(() => import("./admin/pages/insights/InsightsPage"));
const MasterProductsPage = lazy(() => import("./admin/pages/master-data/MasterProductsPage"));
const UsersPage = lazy(() => import("./admin/pages/master-data/UsersPage"));
const InvoiceSettingsPage = lazy(() => import("./admin/pages/master-data/InvoiceSettingsPage"));
const VendorsPage = lazy(() => import("./admin/pages/master-data/VendorsPage"));
const OrdersPage = lazy(() => import("./admin/pages/orders/OrdersPage"));
const CustomersPage = lazy(() => import("./admin/pages/customers/CustomersPage"));
const ProductsPage = lazy(() => import("./admin/pages/catalog/ProductsPage"));
const UpiPaymentsPage = lazy(() => import("./admin/pages/upi-payments/UpiPaymentsPage"));
const PaymentSettingsPage = lazy(() => import("./admin/pages/master-data/PaymentSettingsPage"));
const UpiPaymentPage = lazy(() => import("./pages/UpiPaymentPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));

function isStandaloneRoute(pathname) {
  return pathname === "/login" || pathname.startsWith("/admin");
}

const App = () => {
  const location = useLocation();
  const standalone = isStandaloneRoute(location.pathname);
  const [isLoading, setIsLoading] = useState(!standalone);
  const finishLoading = useCallback(() => setIsLoading(false), []);

  useDocumentVisibilityTitle();

  if (isLoading && !standalone) {
    return <LogoLoader onComplete={finishLoading} />;
  }

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-screen bg-cream-100" />}>
      <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="categories" replace />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="orders" element={<OrdersPage />} />
        {UPI_ENABLED && (
          <Route path="upi-payments" element={<UpiPaymentsPage />} />
        )}
        {UPI_ENABLED && (
          <Route path="payment-settings" element={<PaymentSettingsPage />} />
        )}
        <Route path="customers" element={<CustomersPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="expense-categories" element={<ExpenseCategoriesPage />} />
        <Route path="vendors" element={<VendorsPage />} />
        <Route path="master-products" element={<MasterProductsPage />} />
        <Route path="insights" element={<InsightsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="invoice-number" element={<InvoiceSettingsPage />} />
        <Route path="gstr1" element={<Gstr1Page />} />
      </Route>

      <Route
        path="/"
        element={
          <AppLayout>
            <HomePage />
          </AppLayout>
        }
      />
      <Route
        path="/checkout"
        element={
          <AppLayout>
            <CheckoutPage />
          </AppLayout>
        }
      />
      {UPI_ENABLED && (
        <Route
          path="/upi-payment/:orderId"
          element={
            <AppLayout>
              <UpiPaymentPage />
            </AppLayout>
          }
        />
      )}
      <Route
        path="/payment-success"
        element={
          <AppLayout>
            <PaymentResultPage />
          </AppLayout>
        }
      />
      <Route
        path="/payment-failure"
        element={
          <AppLayout>
            <PaymentResultPage />
          </AppLayout>
        }
      />
      <Route
        path="/checkout/success"
        element={<Navigate to="/payment-success" replace />}
      />
      <Route
        path="/cart"
        element={
          <AppLayout>
            <CartPage />
          </AppLayout>
        }
      />
      <Route
        path="/products/:slug"
        element={
          <AppLayout>
            <ProductPage />
          </AppLayout>
        }
      />
      <Route
        path="/terms"
        element={
          <AppLayout>
            <LegalPage pageKey="terms" />
          </AppLayout>
        }
      />
      <Route
        path="/privacy"
        element={
          <AppLayout>
            <LegalPage pageKey="privacy" />
          </AppLayout>
        }
      />
      <Route
        path="/refund-policy"
        element={
          <AppLayout>
            <LegalPage pageKey="refund" />
          </AppLayout>
        }
      />
      <Route
        path="/shipping-policy"
        element={
          <AppLayout>
            <LegalPage pageKey="shipping" />
          </AppLayout>
        }
      />
      <Route
        path="*"
        element={
          <AppLayout>
            <NotFoundPage />
          </AppLayout>
        }
      />
    </Routes>
      </Suspense>
    </>
  );
};

export default App;
