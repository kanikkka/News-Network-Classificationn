const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("nnc_token");
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem("nnc_token");
    localStorage.removeItem("nnc_user");
    window.dispatchEvent(new Event("nnc:unauthorized"));
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(typeof err.detail === "string" ? err.detail : "Validation or server error");
  }
  return res.json();
}

export async function downloadReport(format, category = "") {
  const token = localStorage.getItem("nnc_token");
  const params = new URLSearchParams({ format });
  if (category && category !== "All") params.append("category", category);

  const res = await fetch(`${API_BASE}/reports/export?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to download report");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `news_classification_report.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}
