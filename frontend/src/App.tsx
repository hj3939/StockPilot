import React from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { api } from "./api";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import RecordDetail from "./pages/RecordDetail";
import Stores from "./pages/Stores";
import Suppliers from "./pages/Suppliers";
import Chat from "./pages/Chat";
import Products from "./pages/Products";
import Transfers from "./pages/Transfers";
import FloatingAssistant from "./components/FloatingAssistant";

const links = [["/dashboard", "Dashboard"], ["/products", "Products"], ["/inventory", "Inventory"], ["/transfers", "Transfers"], ["/stores", "Stores"], ["/suppliers", "Suppliers"], ["/chat", "Assistant"]] as const;
const navIcons: Record<string, React.ReactNode> = {
  "/dashboard": <><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="5" rx="1" /><rect x="13" y="10" width="8" height="11" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /></>,
  "/products": <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
  "/inventory": <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v5h5M10 12h5M10 16h5" /></>,
  "/transfers": <><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" /></>,
  "/stores": <><path d="m3 10 9-7 9 7v10H3z" /><path d="M9 20v-6h6v6" /></>,
  "/suppliers": <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 14a5 5 0 0 1 5 5v1" /></>,
  "/chat": <><path d="M4 5h16v12h-9l-5 4z" /><path d="m12 7 .9 2.4L15 10l-2.1.8L12 13l-.9-2.2L9 10l2.1-.6L12 7Z" /></>,
};
type Theme = "light" | "dark" | "system";

function ThemeControl() {
  const [theme, setTheme] = React.useState<Theme>(() => {
    try { return (localStorage.getItem("stockpilot-theme") as Theme) || "system"; } catch { return "system"; }
  });
  const [prefersDark, setPrefersDark] = React.useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  React.useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      setPrefersDark(media.matches);
      document.documentElement.dataset.theme = theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    try { localStorage.setItem("stockpilot-theme", theme); } catch { /* storage can be disabled */ }
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  const isDark = theme === "dark" || (theme === "system" && prefersDark);
  const nextTheme = isDark ? "light" : "dark";
  return <button type="button" className="theme-toggle" aria-label={`Switch to ${nextTheme} theme`} title={`Switch to ${nextTheme} theme`} aria-pressed={isDark} onClick={() => setTheme(nextTheme)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{isDark ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></> : <path d="M20.4 15.4A8.5 8.5 0 0 1 8.6 3.6 8.5 8.5 0 1 0 20.4 15.4Z" />}</svg></button>;
}

export default function App() {
  const location = useLocation();
  const [loading, setLoading] = React.useState(true);
  const [signedIn, setSignedIn] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState("");
  const [logoutError, setLogoutError] = React.useState("");
  const [loggingOut, setLoggingOut] = React.useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),4000);api.me(controller.signal).then((user: { email: string }) => { setUserEmail(user.email); setSignedIn(true); }).catch(() => setSignedIn(false)).finally(() => {window.clearTimeout(timeout);setLoading(false);});return()=>{window.clearTimeout(timeout);controller.abort();}; }, []);
  React.useEffect(() => {
    if (!userMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !userMenuRef.current?.contains(event.target)) setUserMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [userMenuOpen]);
  async function signOut() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await api.logout();
      setUserMenuOpen(false);
      setSignedIn(false);
      setUserEmail("");
      window.location.replace("/");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not sign out. Please try again.");
      setLoggingOut(false);
    }
  }
  const titles: Record<string, string> = { "/dashboard": "Dashboard", "/products": "Products", "/inventory": "Inventory", "/transfers": "Stock transfers", "/stores": "Stores", "/suppliers": "Suppliers", "/chat": "Assistant" };
  const publicPage = location.pathname === "/" || location.pathname === "/login";
  if (loading && !publicPage) return <div className="page-loading"><span className="spinner" /> Checking session…</div>;
  if (!publicPage && !signedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return <div className={signedIn && !publicPage ? "app-shell" : "public-shell"}>
    {signedIn && !publicPage && <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <Link className="brand" to="/dashboard"><span className="brand-mark">S</span><span>StockPilot</span></Link>
      <p className="nav-caption">Workspace</p><nav aria-label="Main navigation">{links.map(([to, title]) => <Link key={to} className={location.pathname.startsWith(to) ? "nav-link active" : "nav-link"} to={to} onClick={() => setMenuOpen(false)}><svg className="nav-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{navIcons[to]}</svg><span>{title}</span></Link>)}</nav>
      <div className="sidebar-foot"><span className="status-dot" />Demo inventory</div>
    </aside>}
    <div className="main-column">
      <header className="topbar">{signedIn && !publicPage && <button className="menu-toggle" aria-label="Open navigation" onClick={() => setMenuOpen(!menuOpen)}>☰</button>}<div className="top-title">{titles[location.pathname] || (location.pathname.startsWith("/inventory/") ? "Record details" : "StockPilot")}</div><div className="top-actions"><ThemeControl />{signedIn && !publicPage && <div className="user-menu" ref={userMenuRef}><button type="button" className="user-button user-details" aria-haspopup="menu" aria-expanded={userMenuOpen} aria-label={`Account: ${userEmail}`} onClick={() => { setLogoutError(""); setUserMenuOpen((open) => !open); }}><span className="user-avatar" aria-hidden="true">{userEmail.slice(0, 1).toUpperCase()}</span><span className="user-copy"><strong>{userEmail}</strong><small>Account</small></span><svg className="user-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m5 7 5 5 5-5" /></svg></button>{userMenuOpen && <div className="user-dropdown" role="menu"><div className="user-dropdown-email">{userEmail}</div>{logoutError && <p className="logout-error" role="alert">{logoutError}</p>}<button type="button" className="signout-button" role="menuitem" disabled={loggingOut} onClick={() => void signOut()}>{loggingOut ? "Signing out…" : "Sign out"}</button></div>}</div>}</div></header>
      <main className={location.pathname === "/chat" ? "content content-chat" : "content"}><Routes>
        <Route path="/" element={<Home signedIn={signedIn} />} /><Route path="/login" element={<Login onSignedIn={(email) => { setUserEmail(email); setSignedIn(true); }} />} />
        <Route path="/dashboard" element={<Dashboard />} /><Route path="/inventory" element={<Inventory />} /><Route path="/inventory/:recordId" element={<RecordDetail />} />
        <Route path="/products" element={<Products />} /><Route path="/transfers" element={<Transfers />} />
        <Route path="/stores" element={<Stores />} /><Route path="/suppliers" element={<Suppliers />} /><Route path="/chat" element={<Chat />} /><Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes></main>
    </div>{signedIn && <FloatingAssistant />}{menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
  </div>;
}
