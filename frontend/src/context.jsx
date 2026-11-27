import { createContext, useContext, useEffect, useState } from "react";
import api from "./services/api";
import { disconnectSocket } from "./socket";

const AuthContext = createContext();

export function Provider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("collab_user");
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      if (parsed) {
        if (!parsed._id && parsed.id) parsed._id = parsed.id;
        if (!parsed.id && parsed._id) parsed.id = parsed._id;
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  // Sync theme
  useEffect(() => {
    const theme = user?.theme || localStorage.getItem("collab_theme") || "light";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("collab_theme", theme);
  }, [user?.theme]);

  // Validate session on mount
  useEffect(() => {
    const token = localStorage.getItem("collab_token") || localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    api
      .get("/auth/me")
      .then((res) => {
        if (isMounted && res.data?.user) {
          const freshUser = res.data.user;
          if (!freshUser._id && freshUser.id) freshUser._id = freshUser.id;
          if (!freshUser.id && freshUser._id) freshUser.id = freshUser._id;
          setUser(freshUser);
          localStorage.setItem("collab_user", JSON.stringify(freshUser));
        }
      })
      .catch(() => {
        // Token expired or invalid
        if (isMounted) {
          localStorage.removeItem("collab_token");
          localStorage.removeItem("collab_user");
          setUser(null);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const login = (token, u) => {
    const normalized = { ...u };
    if (!normalized._id && normalized.id) normalized._id = normalized.id;
    if (!normalized.id && normalized._id) normalized.id = normalized._id;

    localStorage.setItem("collab_token", token);
    localStorage.setItem("token", token);
    localStorage.setItem("collab_user", JSON.stringify(normalized));
    setUser(normalized);
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore logout errors
    }
    disconnectSocket();
    localStorage.removeItem("collab_token");
    localStorage.removeItem("token");
    localStorage.removeItem("collab_user");
    setUser(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);