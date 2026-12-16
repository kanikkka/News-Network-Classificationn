import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FileSearch,
  Search,
  Layers,
  UploadCloud,
  BarChart3,
  History,
  Bell,
  User,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Newspaper,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const navLinks = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/analyzer", label: "News Analyzer", icon: FileSearch },
  { to: "/search", label: "News Search", icon: Search },
  { to: "/categories", label: "Category Explorer", icon: Layers },
  { to: "/upload", label: "Batch Upload", icon: UploadCloud },
  { to: "/analytics", label: "Analytics Report", icon: BarChart3 },
  { to: "/history", label: "Prediction History", icon: History },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "User Profile", icon: User },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function DashboardLayout() {
  const { user, logout, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiRequest("/notifications")
      .then((d) => setUnreadCount(d.unread_count || 0))
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <Newspaper size={24} color="#FFE492" />
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.98rem", lineHeight: 1.2 }}>News Network</div>
            <div style={{ fontSize: "0.75rem", color: "#A7CEFC" }}>NLP Classification</div>
          </div>
          <button
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(false)}
            style={{ marginLeft: "auto", background: "none", border: "none", color: "#fff", cursor: "pointer" }}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={18} />
              <span>{label}</span>
              {to === "/notifications" && unreadCount > 0 && (
                <span className="badge badge-butter" style={{ marginLeft: "auto", padding: "0.1rem 0.45rem" }}>
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="nav-item"
          style={{ background: "rgba(255,255,255,0.08)", border: "none", cursor: "pointer", marginTop: "0.75rem" }}
        >
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              className="btn btn-secondary mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <span style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--text-secondary)" }}>
              AI/ML News Intelligence Platform
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button className="btn btn-secondary" onClick={toggleTheme} title="Switch Theme">
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === "light" ? "Dark" : "Light"}</span>
            </button>
            <NavLink to="/notifications" className="btn btn-secondary" style={{ position: "relative" }}>
              <Bell size={16} />
              {unreadCount > 0 && <span className="badge badge-butter">{unreadCount}</span>}
            </NavLink>
            <NavLink to="/profile" className="btn btn-secondary">
              <User size={16} />
              <span>{user?.display_name || "Account"}</span>
            </NavLink>
          </div>
        </header>

        <main className="content-wrap">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
