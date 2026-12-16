import React, { useEffect, useState } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Download } from "lucide-react";
import { apiRequest, downloadReport } from "../services/api";

export default function AnalyticsReportPage() {
  const [data, setData] = useState(null);
  const [category, setCategory] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const fetchAnalytics = () => {
    const params = new URLSearchParams();
    if (category !== "All") params.append("category", category);
    if (dateFrom) params.append("date_from", dateFrom);
    if (dateTo) params.append("date_to", dateTo);
    apiRequest(`/analytics?${params.toString()}`).then(setData).catch(() => {});
  };

  useEffect(() => {
    fetchAnalytics();
  }, [category, dateFrom, dateTo]);

  if (!data) return <div className="card">Loading analytical telemetry...</div>;

  const comparisonRows = Object.entries(data.model_comparison || {}).map(([name, m]) => ({
    name,
    accuracy: m.accuracy,
    precision: m.precision_weighted,
    recall: m.recall_weighted,
    f1: m.f1_weighted,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Analytics & Model Evaluation Report</h1>
          <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Filtered prediction analytics and comparative ML evaluation metrics
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.6rem" }}>
          <button className="btn btn-secondary" onClick={() => downloadReport("csv", category)}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn btn-primary" onClick={() => downloadReport("pdf", category)}>
            <Download size={16} /> Export PDF
          </button>
        </div>
      </div>

      <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem", alignItems: "end" }}>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Category Filter</label>
          <select className="select-control" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {data.category_distribution.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Start Date</label>
          <input type="date" className="input-control" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>End Date</label>
          <input type="date" className="input-control" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div style={{ marginLeft: "auto", fontWeight: 700 }}>
          Filtered Articles: {data.total_analyzed}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>Prediction Trends Over Time</h3>
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends_over_time}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#4F9CF9" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>Most Common Extracted Keywords</h3>
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.common_keywords}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="keyword" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" fill="#043873" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>
          Trained Algorithm Comparison (Active Best Model: {data.best_model_name})
        </h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Algorithm</th>
              <th>Test Accuracy</th>
              <th>Weighted Precision</th>
              <th>Weighted Recall</th>
              <th>Weighted F1-Score</th>
            </tr>
          </thead>
          <tbody>
            {comparisonRows.map((row) => (
              <tr key={row.name}>
                <td style={{ fontWeight: 600 }}>{row.name}</td>
                <td>{(row.accuracy * 100).toFixed(2)}%</td>
                <td>{(row.precision * 100).toFixed(2)}%</td>
                <td>{(row.recall * 100).toFixed(2)}%</td>
                <td>{(row.f1 * 100).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
