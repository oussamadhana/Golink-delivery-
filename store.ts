import { useSyncExternalStore } from "react";
import type { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js";
import type { Order } from "./types";
import { lsGet, lsRemove, lsSet } from "./storage";

const LS_ORDERS = "golink.orders.v1";
const LS_CFG = "golink.supabase.v1";

export type StoreMode = "local" | "cloud" | "cloud-error";

export interface StoreState {
  orders: Order[];
  mode: StoreMode;
}

export const SQL_SETUP = `create table if not exists public.orders (
  id text primary key,
  status text not null default 'pending',
  data jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;
create policy "orders_open_demo" on public.orders
  for all using (true) with check (true);

alter publication supabase_realtime add table public.orders;`;

/* ---------------- state ---------------- */
const sortOrders = (arr: Order[]) => [...arr].sort((a, b) => b.createdAt - a.createdAt);

let state: StoreState = { orders: sortOrders(lsGet<Order[]>(LS_ORDERS, [])), mode: "local" };
const SERVER_STATE: StoreState = { orders: [], mode: "local" };
const listeners = new Set<() => void>();

function setState(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => SERVER_STATE;

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/* ---------------- cloud (optional) ---------------- */
export interface CloudConfig {
  url: string;
  key: string;
}

export function getCloudConfig(): CloudConfig | null {
  const stored = lsGet<CloudConfig | null>(LS_CFG, null);
  if (stored?.url && stored?.key) return stored;
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const url = env?.VITE_SUPABASE_URL;
    const key = env?.VITE_SUPABASE_ANON_KEY;
    if (url && key) return { url, key };
  } catch {
    /* ignore */
  }
  return null;
}

export function saveCloudConfig(cfg: CloudConfig | null) {
  if (cfg) lsSet(LS_CFG, cfg);
  else lsRemove(LS_CFG);
}

let client: SupabaseClient | null = null;
let channel: RealtimeChannel | null = null;

function persistLocal() {
  // photos can be big → try, and on failure retry without proofs
  if (!lsSet(LS_ORDERS, state.orders)) {
    lsSet(
      LS_ORDERS,
      state.orders.map((o) => ({ ...o, proof: undefined }))
    );
  }
}

async function refreshFromCloud() {
  if (!client) return;
  const { data, error } = await client.from("orders").select("data").order("created_at", { ascending: false }).limit(300);
  if (error) throw error;
  const orders = sortOrders((data ?? []).map((r: { data: Order }) => r.data).filter(Boolean));
  setState({ orders, mode: "cloud" });
  persistLocal();
}

export async function initCloud(): Promise<void> {
  try {
    if (channel && client) {
      await client.removeChannel(channel);
    }
  } catch {
    /* ignore */
  }
  channel = null;
  client = null;

  const cfg = getCloudConfig();
  if (!cfg) {
    setState({ mode: "local" });
    return;
  }
  try {
    const { createClient } = await import("@supabase/supabase-js");
    client = createClient(cfg.url, cfg.key, { auth: { persistSession: false } });
    await refreshFromCloud();
    channel = client
      .channel("golink-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        refreshFromCloud().catch(() => setState({ mode: "cloud-error" }));
      })
      .subscribe();
  } catch {
    client = null;
    setState({ mode: "cloud-error" });
  }
}

/* ---------------- mutations ---------------- */
export async function saveOrder(order: Order): Promise<void> {
  const exists = state.orders.some((o) => o.id === order.id);
  const next = exists ? state.orders.map((o) => (o.id === order.id ? order : o)) : [order, ...state.orders];
  setState({ orders: sortOrders(next) });
  persistLocal();
  if (client) {
    try {
      const { error } = await client.from("orders").upsert({ id: order.id, status: order.status, data: order });
      if (error) throw error;
    } catch {
      setState({ mode: "cloud-error" });
    }
  }
}

export async function clearOrders(): Promise<void> {
  const ids = state.orders.map((o) => o.id);
  setState({ orders: [] });
  persistLocal();
  if (client && ids.length) {
    try {
      await client.from("orders").delete().in("id", ids);
    } catch {
      setState({ mode: "cloud-error" });
    }
  }
}

export const getOrder = (id: string) => state.orders.find((o) => o.id === id);

/* cross-tab sync for the localStorage fallback */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === LS_ORDERS && state.mode !== "cloud") {
      setState({ orders: sortOrders(lsGet<Order[]>(LS_ORDERS, [])) });
    }
  });
}
