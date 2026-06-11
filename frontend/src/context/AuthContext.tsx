import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { adminUsers } from "../data/adminUsers";

type AuthContextValue = {
  isAuthenticated: boolean;
  username: string | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
};

type StoredAuth = {
  username: string;
  role: "admin";
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_STORAGE_KEY = "streamhud_admin_auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    const savedAuth = localStorage.getItem(AUTH_STORAGE_KEY);

    if (!savedAuth) {
      return;
    }

    try {
      const parsedAuth = JSON.parse(savedAuth) as StoredAuth;

      if (parsedAuth.role === "admin" && parsedAuth.username) {
        setUsername(parsedAuth.username);
      }
    } catch {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  }, []);

  const login = (inputUsername: string, inputPassword: string): boolean => {
    const admin = adminUsers.find(
      (user) =>
        user.username === inputUsername &&
        user.password === inputPassword &&
        user.role === "admin"
    );

    if (!admin) {
      return false;
    }

    const authData: StoredAuth = {
      username: admin.username,
      role: admin.role,
    };

    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
    setUsername(admin.username);

    return true;
  };

  const logout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setUsername(null);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(username),
      username,
      login,
      logout,
    }),
    [username]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}