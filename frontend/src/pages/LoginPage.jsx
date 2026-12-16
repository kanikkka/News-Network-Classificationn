import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Newspaper, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
      <div className="card" style={{ maxWidth: 420, width: "100%", padding: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "1.25rem" }}>
          <div style={{ background: "#043873", padding: "0.55rem", borderRadius: 10 }}>
            <Newspaper size={22} color="#FFE492" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Sign In</h1>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              News Network Classification Platform
            </p>
          </div>
        </div>

        {error && (
          <div style={{ padding: "0.75rem", borderRadius: 8, background: "rgba(220,53,69,0.12)", color: "var(--danger)", marginBottom: "1rem", fontSize: "0.88rem" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>Email</label>
            <input
              type="email"
              required
              className="input-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@newsnetwork.ai"
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>Password</label>
            <input
              type="password"
              required
              className="input-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <LogIn size={16} />
            <span>{loading ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>

        <p style={{ marginTop: "1.25rem", fontSize: "0.88rem", color: "var(--text-secondary)", textAlign: "center" }}>
          New user? <Link to="/register" style={{ color: "var(--accent-primary)", fontWeight: 600 }}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
