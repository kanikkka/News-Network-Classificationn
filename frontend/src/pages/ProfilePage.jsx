import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { setUser, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    apiRequest("/profile").then((p) => {
      setProfile(p);
      setDisplayName(p.display_name);
      setEmail(p.email);
    });
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const updated = await apiRequest("/profile", {
        method: "PUT",
        body: JSON.stringify({ display_name: displayName, email }),
      });
      setUser(updated);
      localStorage.setItem("nnc_user", JSON.stringify(updated));
      setMsg("Profile updated successfully.");
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      await apiRequest("/profile/password", {
        method: "PUT",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setMsg("Password changed successfully.");
    } catch (error) {
      setErr(error.message);
    }
  };

  if (!profile) return <div className="card">Loading profile...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>User Profile</h1>
        <button className="btn btn-danger" onClick={logout}>Sign Out</button>
      </div>

      {msg && <div className="card" style={{ borderColor: "var(--success)", color: "var(--success)" }}>{msg}</div>}
      {err && <div className="card" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>{err}</div>}

      <div className="grid-2">
        <form className="card" onSubmit={handleUpdateProfile} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <h3 style={{ margin: 0 }}>Account Details</h3>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Display Name</label>
            <input className="input-control" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Email Address</label>
            <input type="email" className="input-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
            Member Since: {new Date(profile.created_at).toLocaleDateString()} | Total Classifications: {profile.total_predictions}
          </div>
          <button type="submit" className="btn btn-primary">Save Profile</button>
        </form>

        <form className="card" onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
          <h3 style={{ margin: 0 }}>Change Password</h3>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Current Password</label>
            <input type="password" className="input-control" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div>
            <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>New Password (min 8 characters)</label>
            <input type="password" minLength={8} className="input-control" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary">Update Password</button>
        </form>
      </div>
    </div>
  );
}
