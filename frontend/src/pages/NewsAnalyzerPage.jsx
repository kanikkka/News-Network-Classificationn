import React, { useState } from "react";
import { Sparkles, RotateCcw, Tag, Gauge, MessageSquare, Clock } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { apiRequest } from "../services/api";

export default function NewsAnalyzerPage() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError("");
    if (content.trim().length < 10) {
      setError("Please enter at least 10 characters of news article content.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("/predict", {
        method: "POST",
        body: JSON.stringify({ title, content }),
      });
      setResult(res);
    } catch (err) {
      setError(err.message || "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setTitle("");
    setContent("");
    setResult(null);
    setError("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>News Analyzer</h1>
        <p style={{ margin: "0.2rem 0 0", color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Classify news articles using TF-IDF vectorization, calibrated ML inference, and sentiment scoring
        </p>
      </div>

      <div className="grid-2">
        <form className="card" onSubmit={handleAnalyze} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              News Headline / Title
            </label>
            <input
              type="text"
              className="input-control"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Central Bank Holds Interest Rates Steady Amid Inflation Report"
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>
              News Article Content *
            </label>
            <textarea
              rows={10}
              required
              className="textarea-control"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste the full news article body here for NLP preprocessing and classification..."
            />
          </div>

          {error && (
            <div style={{ padding: "0.7rem", borderRadius: 8, background: "rgba(220,53,69,0.12)", color: "var(--danger)", fontSize: "0.88rem" }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", gap: "0.75rem" }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Sparkles size={16} />
              <span>{loading ? "Analyzing..." : "Analyze News"}</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleClear}>
              <RotateCcw size={16} />
              <span>Clear</span>
            </button>
          </div>
        </form>

        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <h3 style={{ margin: 0, fontSize: "1.05rem" }}>Classification Output</h3>
          {!result ? (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem" }}>
              Submit an article on the left to inspect predicted category, calibrated confidence, top TF-IDF keywords, and sentiment polarity.
            </p>
          ) : (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", alignItems: "center" }}>
                <span className="badge badge-butter" style={{ fontSize: "0.95rem", padding: "0.35rem 0.85rem" }}>
                  Category: {result.predicted_category}
                </span>
                {result.confidence_calibrated && result.confidence != null && (
                  <span className="badge badge-sky">
                    <Gauge size={14} style={{ marginRight: 4 }} />
                    Calibrated Confidence: {(result.confidence * 100).toFixed(1)}%
                  </span>
                )}
                <span className="badge badge-subtle">
                  <MessageSquare size={14} style={{ marginRight: 4 }} />
                  {result.sentiment} ({result.sentiment_polarity >= 0 ? "+" : ""}{result.sentiment_polarity})
                </span>
              </div>

              <div style={{ display: "flex", gap: "1.25rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                <span>Word Count: <strong>{result.word_count}</strong></span>
                <span>Model: <strong>{result.model_name}</strong></span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <Clock size={14} /> {new Date(result.analyzed_at).toLocaleTimeString()}
                </span>
              </div>

              <div>
                <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.45rem" }}>
                  Top 5 Important TF-IDF Keywords
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                  {result.top_keywords.map((kw) => (
                    <span key={kw.keyword} className="badge badge-subtle">
                      <Tag size={12} style={{ marginRight: 4 }} />
                      {kw.keyword} ({kw.score.toFixed(3)})
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.4rem" }}>
                  Category-Wise {result.confidence_calibrated ? "Calibrated Probabilities" : "Decision Scores"}
                </div>
                <div style={{ height: 210 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.category_scores} layout="vertical" margin={{ left: 25 }}>
                      <XAxis type="number" domain={[0, 1]} fontSize={11} />
                      <YAxis type="category" dataKey="category" width={95} fontSize={12} />
                      <Tooltip formatter={(val) => `${(val * 100).toFixed(2)}%`} />
                      <Bar dataKey="score" fill="#4F9CF9" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
