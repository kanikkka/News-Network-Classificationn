import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Newspaper, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setLoading(true);
    try {
      await register(displayName, email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
      <div className="card" style={{ maxWidth: 440, width: "100%", padding: "2rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "1.25rem" }}>
          <div style={{ background: "#043873", padding: "0.55rem", borderRadius: 10 }}>
            <Newspaper size={22} color="#FFE492" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.25rem" }}>Create Account</h1>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              Start classifying news articles with trained NLP models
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
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              className="input-control"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Kanika Rajput"
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>Email</label>
            <input
              type="email"
              required
              className="input-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              className="input-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <UserPlus size={16} />
            <span>{loading ? "Creating account..." : "Register"}</span>
          </button>
        </form>

        <p style={{ marginTop: "1.25rem", fontSize: "0.88rem", color: "var(--text-secondary)", textAlign: "center" }}>
          Already registered? <Link to="/login" style={{ color: "var(--accent-primary)", fontWeight: 600 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
