import React, { useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import { apiRequest } from "../services/api";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);

  const load = () => {
    apiRequest("/notifications").then((d) => setItems(d.items || []));
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiRequest("/notifications/read-all", { method: "PUT" });
    load();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Notifications</h1>
        <button className="btn btn-secondary" onClick={markAllRead}>
          <CheckCheck size={16} /> Mark All as Read
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {items.length === 0 ? (
          <div className="card" style={{ color: "var(--text-secondary)" }}>No notifications yet.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="card" style={{ borderLeft: n.is_read ? "1px solid var(--border-color)" : "4px solid var(--accent-primary)" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <strong>{n.title}</strong>
                <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{new Date(n.created_at).toLocaleString()}</span>
              </div>
              <p style={{ margin: "0.35rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
