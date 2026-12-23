export type InventoryRecord = {
  inventory_record_id: string;
  product_id: string;
  product_name: string;
  category: string;
  store_id: string;
  store_name: string | null;
  supplier_id: string;
  supplier_name: string;
  current_stock: number;
  daily_demand: number;
  reorder_point_units: number;
  stockout_risk: string;
  stock_status: string;
  replenishment_priority: string;
  recommended_reorder_qty: number;
  days_of_stock_cover: number;
  lead_time_days: number;
  safety_stock_units: number;
  estimated_days_until_stockout: number | null;
  record_date: string;
  history?: InventoryRecord[];
  [key: string]: unknown;
};

function csrfHeaders() {
  const token = document.cookie.split("; ").find((row) => row.startsWith("stockpilot_csrf="))?.split("=")[1] || "";
  return { "Content-Type": "application/json", "X-CSRF-Token": decodeURIComponent(token) };
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(path, { credentials: "include", ...init });
  const publicRoute = window.location.pathname === "/" || window.location.pathname === "/login";
  if (response.status === 401 && !publicRoute) {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.location.href = `/login?next=${encodeURIComponent(returnTo)}`;
  }
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export const api = {
  me: (signal?: AbortSignal) => request("/api/v1/auth/me", { signal }),
  login: (email: string, password: string) => request("/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }),
  logout: () => {
    const csrf = document.cookie.split("; ").find((row) => row.startsWith("stockpilot_csrf="))?.split("=")[1];
    return request("/api/v1/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": decodeURIComponent(csrf || "") },
    });
  },
  dashboard: () => request("/api/v1/dashboard/summary"),
  inventory: (params: URLSearchParams) => request(`/api/v1/inventory?${params}`),
  critical: () => request("/api/v1/inventory/critical"),
  record: (id: string) => request(`/api/v1/inventory/${id}`),
  stores: () => request("/api/v1/stores"),
  suppliers: () => request("/api/v1/suppliers"),
  createStore: (store: { store_id: string; name: string; city: string; region: string; status: string }) => request("/api/v1/stores", { method: "POST", headers: csrfHeaders(), body: JSON.stringify(store) }),
  createSupplier: (supplier: { supplier_id: string; name: string; contact_email: string; region: string; contract_status: string; reference_reliability_score: number }) => request("/api/v1/suppliers", { method: "POST", headers: csrfHeaders(), body: JSON.stringify(supplier) }),
  products: () => request("/api/v1/products"),
  createProduct: (product: { product_id: string; name: string; category: string; store_id: string; opening_quantity: string; reorder_point: string | null }) => request("/api/v1/products", { method: "POST", headers: csrfHeaders(), body: JSON.stringify(product) }),
  balances: () => request("/api/v1/inventory/balances"),
  transfers: () => request("/api/v1/inventory/transfers"),
  transferStock: (transfer: { product_id: string; from_store_id: string; to_store_id: string; quantity: string; reason: string }) => request("/api/v1/inventory/transfers", { method: "POST", headers: csrfHeaders(), body: JSON.stringify(transfer) }),
  ask: (question: string, signal?: AbortSignal) => request("/api/v1/assistant/ask", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": decodeURIComponent(document.cookie.split("; ").find((row) => row.startsWith("stockpilot_csrf="))?.split("=")[1] || "") },
    body: JSON.stringify({ question }),
  }),
};
