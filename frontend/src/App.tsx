import React from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import RecordDetail from "./pages/RecordDetail";
import Stores from "./pages/Stores";
import Suppliers from "./pages/Suppliers";
import Chat from "./pages/Chat";

const publicPaths = ["/", "/login"];

export default function App() {
  const location = useLocation();
  const [loading, setLoading] = React.useState(true);
  const [signedIn, setSignedIn] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/v1/auth/me", { credentials: "include" })
      .then((response) => setSignedIn(response.ok))
      .catch(() => setSignedIn(false))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading">Checking session...</div>;
  if (!publicPaths.includes(location.pathname) && !signedIn) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      {signedIn && (
        <aside className="sidebar">
          <Link className="brand" to="/dashboard">StockPilot</Link>
          <nav>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/inventory">Inventory</Link>
            <Link to="/stores">Stores</Link>
            <Link to="/suppliers">Suppliers</Link>
            <Link to="/chat">AI Chat</Link>
          </nav>
        </aside>
      )}
      <main>
        <Routes>
          <Route path="/" element={<Home signedIn={signedIn} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/inventory/:recordId" element={<RecordDetail />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/chat" element={<Chat />} />
        </Routes>
      </main>
    </div>
  );
}
