import React, { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("nnc_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("nnc_token"));
  const [theme, setTheme] = useState(() => localStorage.getItem("nnc_theme") || "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("nnc_theme", theme);
  }, [theme]);

  useEffect(() => {
    const handleUnauth = () => {
      setToken(null);
      setUser(null);
    };
    window.addEventListener("nnc:unauthorized", handleUnauth);
    return () => window.removeEventListener("nnc:unauthorized", handleUnauth);
  }, []);

  useEffect(() => {
    if (token) {
      apiRequest("/settings")
        .then((data) => {
          if (data.theme) setTheme(data.theme);
        })
        .catch(() => {});
    }
  }, [token]);

  const login = async (email, password) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem("nnc_token", data.access_token);
    localStorage.setItem("nnc_user", JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
  };

  const register = async (display_name, email, password) => {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({ display_name, email, password }),
    });
    localStorage.setItem("nnc_token", data.access_token);
    localStorage.setItem("nnc_user", JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
  };

  const logout = async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch (_) {}
    localStorage.removeItem("nnc_token");
    localStorage.removeItem("nnc_user");
    setToken(null);
    setUser(null);
  };

  const toggleTheme = async () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    if (token) {
      try {
        const cur = await apiRequest("/settings");
        await apiRequest("/settings", {
          method: "PUT",
          body: JSON.stringify({
            theme: next,
            notify_on_analysis: cur.notify_on_analysis,
            notify_on_batch: cur.notify_on_batch,
            notify_on_report: cur.notify_on_report,
          }),
        });
      } catch (_) {}
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, token, login, register, logout, theme, setTheme, toggleTheme }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
