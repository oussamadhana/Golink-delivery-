import { useCallback, useEffect, useState } from "react";
import Login from "./screens/Login";
import Customer from "./screens/Customer";
import Driver from "./screens/Driver";
import Admin from "./screens/Admin";
import Track from "./screens/Track";
import { initCloud } from "./lib/store";
import { lsGet, lsRemove, lsSet } from "./lib/storage";
import type { Session } from "./lib/types";

const SESSION_KEY = "golink.session";

function readTrackId(): string | null {
  if (typeof window === "undefined") return null;
  const m = window.location.hash.match(/track=([\w-]+)/);
  return m ? m[1] : null;
}

function validSession(s: Session | null): s is Session {
  if (!s) return false;
  if (s.role === "customer" || s.role === "admin") return true;
  return s.role === "driver" && !!s.driver?.id;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [trackId, setTrackId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // client-only bootstrap (avoids SSR / hydration mismatches)
  useEffect(() => {
    const s = lsGet<Session | null>(SESSION_KEY, null);
    if (validSession(s)) setSession(s);
    setTrackId(readTrackId());
    setReady(true);
    initCloud().catch(() => {});
    const onHash = () => setTrackId(readTrackId());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const login = useCallback((s: Session) => {
    lsSet(SESSION_KEY, s);
    setSession(s);
  }, []);

  const logout = useCallback(() => {
    lsRemove(SESSION_KEY);
    setSession(null);
    window.scrollTo?.(0, 0);
  }, []);

  if (!ready) return null;

  if (trackId) {
    return (
      <Track
        id={trackId}
        onBack={() => {
          window.location.hash = "";
          setTrackId(null);
        }}
      />
    );
  }

  if (!session) return <Login onLogin={login} />;
  if (session.role === "customer") return <Customer onLogout={logout} />;
  if (session.role === "driver" && session.driver) return <Driver driver={session.driver} onLogout={logout} />;
  if (session.role === "admin") return <Admin onLogout={logout} />;
  return <Login onLogin={login} />;
}
