import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const USERS_KEY = "@ai_trainer_users";
const SESSION_KEY = "@ai_trainer_session";

export type AuthUser = { email: string; name: string };

type StoredUser = AuthUser & { password: string };

type AuthContextValue = {
  user: AuthUser | null;
  isReady: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  updateProfile: (name: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function getUsers(): Promise<StoredUser[]> {
  const raw = await AsyncStorage.getItem(USERS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as StoredUser[];
  } catch {
    return [];
  }
}

async function saveUsers(users: StoredUser[]) {
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sessionRaw = await AsyncStorage.getItem(SESSION_KEY);
        if (sessionRaw && !cancelled) {
          const session = JSON.parse(sessionRaw) as { email: string };
          const users = await getUsers();
          const found = users.find(
            (u) => normalizeEmail(u.email) === normalizeEmail(session.email)
          );
          if (found) {
            setUser({ email: found.email, name: found.name });
          } else {
            await AsyncStorage.removeItem(SESSION_KEY);
          }
        }
      } finally {
        if (!cancelled) setIsReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const e = normalizeEmail(email);
    if (!e || !password) {
      return { ok: false as const, message: "Preencha e-mail e senha." };
    }
    const users = await getUsers();
    const found = users.find((u) => normalizeEmail(u.email) === e);
    if (!found || found.password !== password) {
      return { ok: false as const, message: "E-mail ou senha incorretos." };
    }
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ email: found.email }));
    setUser({ email: found.email, name: found.name });
    return { ok: true as const };
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const n = name.trim();
      const e = normalizeEmail(email);
      if (!n) return { ok: false as const, message: "Informe seu nome." };
      if (!e || !e.includes("@")) {
        return { ok: false as const, message: "E-mail inválido." };
      }
      if (password.length < 6) {
        return {
          ok: false as const,
          message: "A senha deve ter pelo menos 6 caracteres.",
        };
      }
      const users = await getUsers();
      if (users.some((u) => normalizeEmail(u.email) === e)) {
        return { ok: false as const, message: "Este e-mail já está cadastrado." };
      }
      const newUser: StoredUser = { email: e, name: n, password };
      users.push(newUser);
      await saveUsers(users);
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ email: e }));
      setUser({ email: e, name: n });
      return { ok: true as const };
    },
    []
  );

  const updateProfile = useCallback(
    async (name: string) => {
      const n = name.trim();
      if (!n) return { ok: false as const, message: "Informe um nome válido." };
      if (!user) return { ok: false as const, message: "Sessão inválida." };
      const users = await getUsers();
      const idx = users.findIndex(
        (u) => normalizeEmail(u.email) === normalizeEmail(user.email)
      );
      if (idx === -1) return { ok: false as const, message: "Usuário não encontrado." };
      users[idx] = { ...users[idx], name: n };
      await saveUsers(users);
      setUser({ email: users[idx].email, name: n });
      return { ok: true as const };
    },
    [user]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) return { ok: false as const, message: "Sessão inválida." };
      if (newPassword.length < 6) {
        return {
          ok: false as const,
          message: "A nova senha deve ter pelo menos 6 caracteres.",
        };
      }
      const users = await getUsers();
      const idx = users.findIndex(
        (u) => normalizeEmail(u.email) === normalizeEmail(user.email)
      );
      if (idx === -1) return { ok: false as const, message: "Usuário não encontrado." };
      if (users[idx].password !== currentPassword) {
        return { ok: false as const, message: "Senha atual incorreta." };
      }
      users[idx] = { ...users[idx], password: newPassword };
      await saveUsers(users);
      return { ok: true as const };
    },
    [user]
  );

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isReady,
      login,
      register,
      updateProfile,
      changePassword,
      logout,
    }),
    [user, isReady, login, register, updateProfile, changePassword, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
