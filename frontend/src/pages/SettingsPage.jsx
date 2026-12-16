import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
  const { theme, setTheme } = useAuth();
  const [prefs, setPrefs] = useState(null);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    apiRequest("/settings").then(setPrefs);
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMsg("");
    await apiRequest("/settings", {
      method: "PUT",
      body: JSON.stringify({
        theme,
        notify_on_analysis: prefs.notify_on_analysis,
        notify_on_batch: prefs.notify_on_batch,
        notify_on_report: prefs.notify_on_report,
      }),
    });
    setSavedMsg("Settings persisted to database.");
  };

  if (!prefs) return <div className="card">Loading settings...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Application Settings</h1>

      <form className="card" onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "1rem", maxWidth: 640 }}>
        <div>
          <label style={{ display: "block", fontSize: "0.88rem", fontWeight: 600, marginBottom: "0.4rem" }}>Appearance Theme</label>
          <select className="select-control" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="light">Light Mode (Navy & Sky Blue)</option>
            <option value="dark">Dark Mode (Deep Navy & Charcoal)</option>
          </select>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
          <div style={{ fontSize: "0.88rem", fontWeight: 600 }}>Notification Preferences</div>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              type="checkbox"
              checked={prefs.notify_on_analysis}
              onChange={(e) => setPrefs({ ...prefs, notify_on_analysis: e.target.checked })}
            />
            Notify when single article analysis finishes
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              type="checkbox"
              checked={prefs.notify_on_batch}
              onChange={(e) => setPrefs({ ...prefs, notify_on_batch: e.target.checked })}
            />
            Notify when batch file classification completes
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <input
              type="checkbox"
              checked={prefs.notify_on_report}
              onChange={(e) => setPrefs({ ...prefs, notify_on_report: e.target.checked })}
            />
            Notify when CSV/PDF reports are generated
          </label>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "0.85rem", borderRadius: 8, fontSize: "0.85rem" }}>
          <div><strong>Application Version:</strong> {prefs.app_version}</div>
          <div><strong>Active NLP Classifier:</strong> {prefs.active_model}</div>
        </div>

        {savedMsg && <div style={{ color: "var(--success)", fontWeight: 600, fontSize: "0.88rem" }}>{savedMsg}</div>}
        <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }}>Save Preferences</button>
      </form>
    </div>
  );
}
