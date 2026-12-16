import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from "recharts";
import { FileText, Activity, Award, Cpu, ArrowRight } from "lucide-react";
import { apiRequest } from "../services/api";

const CHART_COLORS = ["#043873", "#4F9CF9", "#A7CEFC", "#FFE492", "#2B6CB0", "#63B3ED"];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/dashboard")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card">Loading dashboard telemetry...</div>;
  if (error) return <div className="card" style={{ color: "var(--danger)" }}>{error}</div>;

  const metrics = data?.model_performance?.metrics || {};

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Overview Dashboard</h1>
          <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Live classification metrics and trained ML model diagnostics
          </p>
        </div>
        <Link to="/analyzer" className="btn btn-primary">
          <span>Analyze Article</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className="grid-4">
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            <span>Total Articles Analyzed</span>
            <FileText size={18} color="#4F9CF9" />
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 700, marginTop: "0.4rem" }}>{data.total_articles_analyzed}</div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            <span>Total Predictions Saved</span>
            <Activity size={18} color="#4F9CF9" />
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: 700, marginTop: "0.4rem" }}>{data.total_predictions}</div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            <span>Most Frequent Category</span>
            <Award size={18} color="#4F9CF9" />
          </div>
          <div style={{ fontSize: "1.4rem", fontWeight: 700, marginTop: "0.55rem" }}>
            {data.most_frequent_category || "No data yet"}
          </div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            <span>Active ML Model</span>
            <Cpu size={18} color="#4F9CF9" />
          </div>
          <div style={{ fontSize: "0.98rem", fontWeight: 700, marginTop: "0.5rem" }}>
            {data.model_performance?.best_model_name || "N/A"}
          </div>
          <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
            Accuracy: {metrics.accuracy ? `${(metrics.accuracy * 100).toFixed(1)}%` : "N/A"} | F1: {metrics.f1_weighted ?? "N/A"}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>Category Distribution</h3>
          {data.category_distribution.length === 0 ? (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
              No predictions recorded yet. Classify an article in News Analyzer to populate this chart.
            </p>
          ) : (
            <div style={{ height: 270 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="category" stroke="var(--text-secondary)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--text-secondary)" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4F9CF9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>Sentiment Distribution</h3>
          {data.total_articles_analyzed === 0 ? (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
              Sentiment breakdown will appear once articles are analyzed.
            </p>
          ) : (
            <div style={{ height: 270 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.sentiment_distribution} dataKey="count" nameKey="sentiment" outerRadius={90} label>
                    {data.sentiment_distribution.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>Recent Prediction Activity</h3>
        {data.recent_activity.length === 0 ? (
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            No prediction records found in your account yet.
          </p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Article Title</th>
                <th>Predicted Category</th>
                <th>Confidence</th>
                <th>Sentiment</th>
                <th>Words</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_activity.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 500 }}>{item.title}</td>
                  <td><span className="badge badge-sky">{item.predicted_category}</span></td>
                  <td>{item.confidence != null ? `${(item.confidence * 100).toFixed(1)}%` : "N/A"}</td>
                  <td><span className="badge badge-subtle">{item.sentiment}</span></td>
                  <td>{item.word_count}</td>
                  <td style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                    {new Date(item.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
