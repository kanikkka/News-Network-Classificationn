import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { apiRequest } from "../services/api";

export default function NewsSearchPage() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [sentiment, setSentiment] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [categories, setCategories] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const runSearch = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q, category, sentiment, sort_by: sortBy });
      if (dateFrom) params.append("date_from", dateFrom);
      const data = await apiRequest(`/search?${params.toString()}`);
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest("/categories").then((d) => setCategories(d.categories.map((c) => c.category))).catch(() => {});
    runSearch();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>News Search</h1>
        <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Query and filter your saved analyzed news repository
        </p>
      </div>

      <div className="card" style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr auto", gap: "0.75rem", alignItems: "end" }}>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Keywords</label>
          <input className="input-control" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or body..." />
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Category</label>
          <select className="select-control" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Sentiment</label>
          <select className="select-control" value={sentiment} onChange={(e) => setSentiment(e.target.value)}>
            <option value="All">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Neutral">Neutral</option>
            <option value="Negative">Negative</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>From Date</label>
          <input type="date" className="input-control" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>Sort By</label>
          <select className="select-control" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="confidence">Highest Confidence</option>
          </select>
        </div>
        <button className="btn btn-primary" onClick={runSearch} disabled={loading}>
          <Search size={16} />
          <span>Search</span>
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
        {results.length === 0 ? (
          <div className="card" style={{ color: "var(--text-secondary)" }}>
            No saved articles match your active search filters.
          </div>
        ) : (
          results.map((item) => (
            <div key={item.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{item.title}</h3>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <span className="badge badge-sky">{item.predicted_category}</span>
                  <span className="badge badge-subtle">{item.sentiment}</span>
                  {item.confidence != null && (
                    <span className="badge badge-butter">{(item.confidence * 100).toFixed(1)}%</span>
                  )}
                </div>
              </div>
              <p style={{ margin: "0.6rem 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                {item.content.slice(0, 260)}{item.content.length > 260 ? "..." : ""}
              </p>
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                Words: {item.word_count} | Analyzed: {new Date(item.created_at).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
