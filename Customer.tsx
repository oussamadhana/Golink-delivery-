import { useMemo, useState } from "react";
import AppHeader from "../components/AppHeader";
import OrderCard from "../components/OrderCard";
import { useToast } from "../components/Toast";
import NewOrder, { type Client } from "./NewOrder";
import { useStore, saveOrder } from "../lib/store";
import { lsGet, lsSet } from "../lib/storage";
import { isActive, shareTracking, uid } from "../lib/format";

function useClient(): Client {
  return useMemo(() => {
    const c = lsGet<Client | null>("golink.client", null);
    if (c?.id) return c;
    const fresh = { id: uid("C"), name: "", phone: "" };
    lsSet("golink.client", fresh);
    return fresh;
  }, []);
}

export default function Customer({ onLogout }: { onLogout: () => void }) {
  const client = useClient();
  const { orders } = useStore();
  const [tab, setTab] = useState<"new" | "orders">("new");
  const toast = useToast();

  const mine = orders.filter((o) => o.clientId === client.id);
  const activeCount = mine.filter(isActive).length;

  return (
    <div className="min-h-screen pb-10">
      <AppHeader title="مرحباً بك 👋" subtitle="باتنة · فسديس" icon="🙋" onLogout={onLogout} />
      <div className="mx-auto max-w-md px-4 pt-4">
        <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1">
          <button
            onClick={() => setTab("new")}
            className={`rounded-xl py-2.5 text-sm font-extrabold transition ${tab === "new" ? "bg-white text-teal-800 shadow" : "text-slate-500"}`}
          >
            طلب جديد
          </button>
          <button
            onClick={() => setTab("orders")}
            className={`rounded-xl py-2.5 text-sm font-extrabold transition ${tab === "orders" ? "bg-white text-teal-800 shadow" : "text-slate-500"}`}
          >
            طلباتي {activeCount > 0 && <span className="mr-1 rounded-full bg-amber-500 px-1.5 text-[11px] text-white">{activeCount}</span>}
          </button>
        </div>

        {tab === "new" ? (
          <NewOrder client={client} toast={toast.show} onCreated={() => setTab("orders")} />
        ) : mine.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center">
            <div className="text-5xl">🧾</div>
            <p className="mt-3 text-sm font-bold text-slate-700">لا توجد طلبات بعد</p>
            <button onClick={() => setTab("new")} className="mt-4 rounded-2xl bg-teal-700 px-6 py-3 text-sm font-bold text-white">
              اطلب الآن
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {mine.map((o) => (
              <OrderCard key={o.id} order={o} view="customer" showSteps>
                {isActive(o) && (
                  <button
                    onClick={async () => toast.show(await shareTracking(o))}
                    className="flex-1 rounded-xl bg-teal-50 py-2.5 text-xs font-bold text-teal-800 active:scale-95"
                  >
                    🔗 مشاركة التتبع
                  </button>
                )}
                {o.status === "pending" && (
                  <button
                    onClick={() => saveOrder({ ...o, status: "cancelled" })}
                    className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 active:scale-95"
                  >
                    إلغاء
                  </button>
                )}
              </OrderCard>
            ))}
          </div>
        )}
      </div>
      {toast.node}
    </div>
  );
}
