"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

import { api, ApiError } from "./api";

type User = {
  id: string;
  username: string;
  email: string;
  displayName?: string;
  role: string;
};

type AuthContextType = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem("accessToken");

    if (!savedToken) {
      setLoading(false);
      return;
    }

    setToken(savedToken);
  }, []);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let checking = false;

    async function refreshProfile() {
      if (cancelled || checking) return;

      checking = true;

      try {
        const profile = await api<User>(
          "/auth/me",
          {},
          token!
        );

        if (
          !cancelled &&
          localStorage.getItem("accessToken") === token
        ) {
          setUser(profile);
        }
      } catch (error) {
        if (cancelled) return;

        if (
          error instanceof ApiError &&
          error.status === 401 &&
          localStorage.getItem("accessToken") === token
        ) {
          localStorage.removeItem("accessToken");

          setToken(null);
          setUser(null);

          window.location.replace("/login");
        }
      } finally {
        checking = false;

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    refreshProfile();

    const timer = window.setInterval(
      refreshProfile,
      5000
    );

    window.addEventListener("focus", refreshProfile);

    return () => {
      cancelled = true;

      window.clearInterval(timer);

      window.removeEventListener(
        "focus",
        refreshProfile
      );
    };
  }, [token]);

  function saveSession(data: {
    accessToken: string;
    user: User;
  }) {
    localStorage.setItem("accessToken", data.accessToken);

    setToken(data.accessToken);
    setUser(data.user);
    setLoading(false);
  }

  async function login(email: string, password: string) {
    const data = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    saveSession(data);
  }

  async function register(
    username: string,
    email: string,
    password: string
  ) {
    const data = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username,
        email,
        password,
      }),
    });

    saveSession(data);
  }

  function logout() {
    localStorage.removeItem("accessToken");

    setToken(null);
    setUser(null);
    setLoading(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("AuthProvider is missing");
  }

  return context;
}