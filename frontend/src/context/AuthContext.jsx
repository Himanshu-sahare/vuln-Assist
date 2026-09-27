/*
  AuthContext - holds the logged-in user and exposes login/register/logout.
  user states: undefined = still checking, null = logged out, object = logged in.
*/
import { createContext, useContext, useEffect, useState } from "react";
import { api, errText } from "@/lib/api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);

  // On first load, if we have a token, check whether it's still valid.
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return setUser(null);
    api
      .get("/auth/me")
      .then((res) => setUser(res.data))
      .catch(() => {
        localStorage.removeItem("token");
        setUser(null);
      });
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("token", data.token);
    setUser(data.user);
  };

  const register = async (name, email, password) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    localStorage.setItem("token", data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, errText }}>
      {children}
    </AuthContext.Provider>
  );
}
