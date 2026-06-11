import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { loginRequest, logoutRequest } from "../api/client";

type AuthContextValue = {
  isAuthenticated: boolean;
  username: string | null;
  login: (username: string, password: string) => Promise<boolean>;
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

  const login = async (
    inputUsername: string,
    inputPassword: string
  ): Promise<boolean> => {
    try {
      const result = await loginRequest(inputUsername, inputPassword);

      if (!result.success || !result.username) {
        return false;
      }

      const authData: StoredAuth = {
        username: result.username,
        role: "admin",
      };

      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
      setUsername(result.username);

      return true;
    } catch {
      return false;
    }
  };

  const logout = () => {
    void logoutRequest();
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