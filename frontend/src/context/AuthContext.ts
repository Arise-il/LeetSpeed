
import { createContext, useContext } from "react";
import type { User } from "../types/auth";

export type AuthContextType = {
  accessToken: string | null;
  user: User | null;
  authLoading: boolean;
  userLoading: boolean;
  isAdmin: boolean;
  refreshUser: () => Promise<void>;
  login: (token: string) => void;
  logout: (accessToken: string) => Promise<void>;
};

export const AuthContext = createContext<
  AuthContextType | undefined
>(undefined);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider",
    );
  }

  return context;
}
