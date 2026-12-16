import React, { useEffect, useState } from "react";
import { Trash2, Eye } from "lucide-react";
import { apiRequest } from "../services/api";

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  const loadHistory = () => {
    const params = new URLSearchParams({ page: String(page), page_size: "12", q, category });
    if (dateFrom) params.append("date_from", dateFrom);
    apiRequest(`/history?${params.toString()}`).then((d) => {
      setItems(d.items || []);
      setTotal(d.total || 0);
    });
  };

  useEffect(() => {
    loadHistory();
  }, [page, q, category, dateFrom]);

  const handleDelete = async (id) => {
    await apiRequest(`/history/${id}`, { method: "DELETE" });
    loadHistory();
  };

  const handleClearAll = async () => {
    if (!window.confirm("Are you sure you want to permanently delete all your prediction history?")) return;
    await apiRequest("/history", { method: "DELETE" });
    loadHistory();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Prediction History ({total})</h1>
          <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Persistent per-user prediction logs stored in SQLite/PostgreSQL
          </p>
        </div>
        {total > 0 && (
          <button className="btn btn-danger" onClick={handleClearAll}>
            <Trash2 size={16} /> Clear All History
          </button>
        )}
      </div>

      <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <input className="input-control" style={{ maxWidth: 280 }} value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} placeholder="Search history..." />
        <select className="select-control" style={{ maxWidth: 200 }} value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }}>
          <option value="All">All Categories</option>
          <option value="Technology">Technology</option>
          <option value="Business">Business</option>
          <option value="Sports">Sports</option>
          <option value="Health">Health</option>
          <option value="Politics">Politics</option>
          <option value="Entertainment">Entertainment</option>
        </select>
        <input type="date" className="input-control" style={{ maxWidth: 180 }} value={dateFrom} onChange={(e) => { setPage(1); setDateFrom(e.target.value); }} />
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        {items.length === 0 ? (
          <p style={{ color: "var(--text-secondary)" }}>No prediction history found.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Confidence</th>
                <th>Sentiment</th>
                <th>Source</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id}>
                  <td style={{ fontWeight: 500 }}>{row.title}</td>
                  <td><span className="badge badge-sky">{row.predicted_category}</span></td>
                  <td>{row.confidence != null ? `${(row.confidence * 100).toFixed(1)}%` : "N/A"}</td>
                  <td>{row.sentiment}</td>
                  <td>{row.source_type}</td>
                  <td style={{ fontSize: "0.82rem" }}>{new Date(row.created_at).toLocaleDateString()}</td>
                  <td style={{ display: "flex", gap: "0.4rem" }}>
                    <button className="btn btn-secondary" style={{ padding: "0.35rem 0.6rem" }} onClick={() => setSelectedItem(row)}>
                      <Eye size={14} />
                    </button>
                    <button className="btn btn-danger" style={{ padding: "0.35rem 0.6rem" }} onClick={() => handleDelete(row.id)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {total > 12 && (
          <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", justifyContent: "flex-end" }}>
            <button className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span style={{ alignSelf: "center", fontSize: "0.88rem" }}>Page {page}</span>
            <button className="btn btn-secondary" disabled={page * 12 >= total} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </div>

      {selectedItem && (
        <div className="modal-backdrop" onClick={() => setSelectedItem(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{selectedItem.title}</h3>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.85rem", flexWrap: "wrap" }}>
              <span className="badge badge-butter">{selectedItem.predicted_category}</span>
              <span className="badge badge-sky">Sentiment: {selectedItem.sentiment} ({selectedItem.sentiment_polarity})</span>
              <span className="badge badge-subtle">Words: {selectedItem.word_count}</span>
            </div>
            <p style={{ whiteSpace: "pre-wrap", fontSize: "0.92rem", color: "var(--text-secondary)" }}>
              {selectedItem.content}
            </p>
            <button className="btn btn-primary" onClick={() => setSelectedItem(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
