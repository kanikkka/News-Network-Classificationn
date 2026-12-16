import React, { useState } from "react";
import { UploadCloud, Download, FileSpreadsheet } from "lucide-react";
import { apiRequest, downloadReport } from "../services/api";

export default function BatchUploadPage() {
  const [file, setFile] = useState(null);
  const [previewRows, setPreviewRows] = useState([]);
  const [batchResult, setBatchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    setError("");
    setBatchResult(null);
    setPreviewRows([]);
    if (!selected) return;
    if (selected.size > 10 * 1024 * 1024) {
      setError("File exceeds 10 MB limit.");
      return;
    }
    setFile(selected);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "");
      const lines = text.split(/\r?\n/).filter(Boolean).slice(0, 6);
      setPreviewRows(lines);
    };
    reader.readAsText(selected);
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const data = await apiRequest("/upload/batch", { method: "POST", body: formData });
      setBatchResult(data);
    } catch (err) {
      setError(err.message || "Batch classification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>File Upload & Batch Classification</h1>
        <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Upload CSV (title, content columns) or TXT files for bulk NLP classification and report export
        </p>
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.85rem", alignItems: "center" }}>
          <input type="file" accept=".csv,.txt" onChange={handleFileChange} className="input-control" style={{ maxWidth: 380 }} />
          <button className="btn btn-primary" onClick={handleUpload} disabled={!file || loading}>
            <UploadCloud size={16} />
            <span>{loading ? "Classifying Batch..." : "Upload & Classify"}</span>
          </button>
        </div>

        {error && (
          <div style={{ padding: "0.7rem", borderRadius: 8, background: "rgba(220,53,69,0.12)", color: "var(--danger)", fontSize: "0.88rem" }}>
            {error}
          </div>
        )}

        {previewRows.length > 0 && !batchResult && (
          <div>
            <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.4rem" }}>
              <FileSpreadsheet size={14} style={{ marginRight: 4 }} />
              File Preview (First {previewRows.length} lines)
            </div>
            <pre style={{ background: "var(--bg-subtle)", padding: "0.85rem", borderRadius: 8, overflowX: "auto", fontSize: "0.82rem" }}>
              {previewRows.join("\n")}
            </pre>
          </div>
        )}
      </div>

      {batchResult && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
            <div>
              <h3 style={{ margin: 0 }}>Batch Classification Results ({batchResult.processed_count} classified, {batchResult.skipped_count} skipped)</h3>
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                {batchResult.category_breakdown.map((b) => (
                  <span key={b.category} className="badge badge-sky">{b.category}: {b.count}</span>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: "0.6rem" }}>
              <button className="btn btn-secondary" onClick={() => downloadReport("csv")}>
                <Download size={15} /> CSV Report
              </button>
              <button className="btn btn-primary" onClick={() => downloadReport("pdf")}>
                <Download size={15} /> PDF Report
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Predicted Category</th>
                  <th>Confidence</th>
                  <th>Sentiment</th>
                  <th>Top Keywords</th>
                </tr>
              </thead>
              <tbody>
                {batchResult.predictions.map((p, idx) => (
                  <tr key={idx}>
                    <td>{p.title}</td>
                    <td><span className="badge badge-butter">{p.predicted_category}</span></td>
                    <td>{p.confidence != null ? `${(p.confidence * 100).toFixed(1)}%` : "N/A"}</td>
                    <td>{p.sentiment}</td>
                    <td style={{ fontSize: "0.82rem" }}>{p.top_keywords.map((k) => k.keyword).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
