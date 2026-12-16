import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";

export default function CategoryExplorerPage() {
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest("/categories")
      .then((d) => setCategories(d.categories || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card">Loading learned dataset categories...</div>;

  const visible = selected === "All" ? categories : categories.filter((c) => c.category === selected);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.45rem" }}>Category Explorer</h1>
          <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Dynamically inspect classes, TF-IDF keywords, and sample corpus articles learned during training
          </p>
        </div>
        <select className="select-control" style={{ width: 220 }} value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="All">All Learned Categories ({categories.length})</option>
          {categories.map((c) => <option key={c.category} value={c.category}>{c.category}</option>)}
        </select>
      </div>

      <div className="grid-2">
        {visible.map((cat) => (
          <div key={cat.category} className="card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.2rem" }}>{cat.category}</h2>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <span className="badge badge-sky">Corpus: {cat.dataset_article_count}</span>
                <span className="badge badge-butter">Your Predictions: {cat.user_predicted_count}</span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.35rem" }}>Top TF-IDF Terms</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                {cat.top_keywords.slice(0, 8).map((k) => (
                  <span key={k.keyword} className="badge badge-subtle">{k.keyword}</span>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.35rem" }}>Reference Corpus Articles</div>
              <ul style={{ margin: 0, paddingLeft: "1.15rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                {cat.sample_articles.slice(0, 3).map((art, i) => (
                  <li key={i} style={{ marginBottom: "0.35rem" }}>
                    <strong style={{ color: "var(--text-primary)" }}>{art.title}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
