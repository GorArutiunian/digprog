import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { fetchAccount, signOut as requestSignOut, type Account } from "./access";

type SessionState = {
  /** "loading" until the first check finishes; "error" when the server could not be reached. */
  status: "loading" | "ready" | "error";
  user: Account | null;
  /** Re-reads the account from the server (for example after a purchase). */
  refresh: () => Promise<Account | null>;
  /** Use the account the server just returned after sign-in, sign-up, or a reset. */
  setUser: (user: Account | null) => void;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionState["status"]>("loading");
  const [user, setUserState] = useState<Account | null>(null);

  const refresh = useCallback(async () => {
    try {
      const account = await fetchAccount();
      setUserState(account);
      setStatus("ready");
      return account;
    } catch {
      setStatus((current) => (current === "ready" ? current : "error"));
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<SessionState>(
    () => ({
      status,
      user,
      refresh,
      setUser: (next) => {
        setUserState(next);
        setStatus("ready");
      },
      signOut: async () => {
        await requestSignOut();
        setUserState(null);
        setStatus("ready");
      },
    }),
    [status, user, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>.");
  return value;
}

/** Only allows same-site paths as a post-sign-in destination. */
export function safeNext(value: string | null, fallback = "/app/learn") {
  return value && /^\/(?![/\\])/.test(value) ? value : fallback;
}
