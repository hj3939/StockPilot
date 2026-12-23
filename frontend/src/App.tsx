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

const links = [["/dashboard", "Dashboard"], ["/inventory", "Inventory"], ["/stores", "Stores"], ["/suppliers", "Suppliers"], ["/chat", "Assistant"]];
type Theme = "light" | "dark" | "system";

function ThemeControl() {
  const [theme, setTheme] = React.useState<Theme>(() => {
    try { return (localStorage.getItem("stockpilot-theme") as Theme) || "system"; } catch { return "system"; }
  });
  React.useEffect(() => {
    const apply = () => document.documentElement.dataset.theme = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
    apply();
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    try { localStorage.setItem("stockpilot-theme", theme); } catch { /* storage can be disabled */ }
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  return <label className="theme-control"><span className="sr-only">Colour theme</span><select aria-label="Colour theme" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}><option value="system">System theme</option><option value="light">Light theme</option><option value="dark">Dark theme</option></select></label>;
}

export default function App() {
  const location = useLocation();
  const [loading, setLoading] = React.useState(true);
  const [signedIn, setSignedIn] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  React.useEffect(() => { const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),4000);api.me(controller.signal).then(() => setSignedIn(true)).catch(() => setSignedIn(false)).finally(() => {window.clearTimeout(timeout);setLoading(false);});return()=>{window.clearTimeout(timeout);controller.abort();}; }, []);
  const titles: Record<string, string> = { "/dashboard": "Dashboard", "/inventory": "Inventory", "/stores": "Stores", "/suppliers": "Suppliers", "/chat": "Assistant" };
  const publicPage = location.pathname === "/" || location.pathname === "/login";
  if (loading && !publicPage) return <div className="page-loading"><span className="spinner" /> Checking session…</div>;
  if (!publicPage && !signedIn) return <Navigate to="/login" state={{ from: location }} replace />;
  return <div className={signedIn && !publicPage ? "app-shell" : "public-shell"}>
    {signedIn && !publicPage && <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <Link className="brand" to="/dashboard"><span className="brand-mark">S</span><span>StockPilot</span></Link>
      <p className="nav-caption">Workspace</p><nav aria-label="Main navigation">{links.map(([to, title]) => <Link key={to} className={location.pathname.startsWith(to) ? "nav-link active" : "nav-link"} to={to} onClick={() => setMenuOpen(false)}><span className="nav-glyph" aria-hidden="true">{title === "Dashboard" ? "◫" : title === "Inventory" ? "▤" : title === "Stores" ? "⌂" : title === "Suppliers" ? "⇄" : "✳"}</span>{title}</Link>)}</nav>
      <div className="sidebar-tools"><div className="sidebar-foot"><span className="status-dot" />Demo inventory</div><ThemeControl /><button className="signout-button" onClick={async () => { await api.logout().catch(() => undefined); setSignedIn(false); window.location.assign("/"); }}>Sign out</button></div>
    </aside>}
    <div className="main-column">
      <header className="topbar">{signedIn && !publicPage && <button className="menu-toggle" aria-label="Open navigation" onClick={() => setMenuOpen(!menuOpen)}>☰</button>}<div className="top-title">{titles[location.pathname] || (location.pathname.startsWith("/inventory/") ? "Record details" : "StockPilot")}</div><div className="top-actions">{(!signedIn || publicPage) && <ThemeControl />}</div></header>
      <main className={location.pathname === "/chat" ? "content content-chat" : "content"}><Routes>
        <Route path="/" element={<Home signedIn={signedIn} />} /><Route path="/login" element={<Login onSignedIn={() => setSignedIn(true)} />} />
        <Route path="/dashboard" element={<Dashboard />} /><Route path="/inventory" element={<Inventory />} /><Route path="/inventory/:recordId" element={<RecordDetail />} />
        <Route path="/stores" element={<Stores />} /><Route path="/suppliers" element={<Suppliers />} /><Route path="/chat" element={<Chat />} /><Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes></main>
    </div>{menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
  </div>;
}
