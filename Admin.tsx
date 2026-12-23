import { useState } from "react";
import AppHeader from "../components/AppHeader";
import OrderCard from "../components/OrderCard";
import CloudSettings from "../components/CloudSettings";
import { clearOrders, saveOrder, useStore } from "../lib/store";
import { COMMISSION_RATE, PLACES } from "../lib/geo";
import { fmtDA, isActive, newOtp, uid } from "../lib/format";
import type { Order, OrderStatus, ServiceId } from "../lib/types";

type Filter = "all" | "pending" | "active" | "delivered" | "cancelled";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "pending", label: "بانتظار" },
  { id: "active", label: "جارية" },
  { id: "delivered", label: "منجزة" },
  { id: "cancelled", label: "ملغاة" },
];

function seed(): Order[] {
  const defs: [ServiceId, number, number, number, OrderStatus, number][] = [
    ["ride", 0, 1, 4.2, "delivered", 300],
    ["agency", 1, 3, 6.5, "delivered", 450],
    ["wholesale", 0, 4, 14.8, "delivered", 1000],
    ["heavy", 2, 4, 15.5, "pending", 2600],
    ["rdv", 1, 0, 3.1, "accepted", 500],
    ["ride", 3, 0, 9.2, "cancelled", 400],
  ];
  const now = Date.now();
  return defs.map(([service, a, b, km, status, price], i) => ({
    id: uid("GL"),
    createdAt: now - (i + 1) * 40 * 60000,
    clientId: "demo",
    customerName: ["أمين", "سارة", "كريم", "ليلى", "ياسين", "نور"][i],
    phone: `0550 12 34 5${i}`,
    service,
    pickup: PLACES[a],
    stops: [PLACES[b]],
    km,
    routeSource: "estimate" as const,
    suggested: price,
    price,
    nego: 0,
    payment: "COD" as const,
    notes: "",
    scheduledAt: null,
    status,
    otp: newOtp(),
    ...(status === "delivered" || status === "accepted"
      ? { driverId: "D-DEMO", driverName: "سائق تجريبي", driverPhone: "0661 00 00 00", acceptedAt: now }
      : {}),
    ...(status === "delivered" ? { deliveredAt: now - i * 20 * 60000, commission: Math.round(price * COMMISSION_RATE) } : {}),
  }));
}

export default function Admin({ onLogout }: { onLogout: () => void }) {
  const { orders, mode } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [settings, setSettings] = useState(false);

  const delivered = orders.filter((o) => o.status === "delivered");
  const commissions = delivered.reduce((a, o) => a + (o.commission ?? Math.round(o.price * COMMISSION_RATE)), 0);
  const codCollected = delivered.reduce((a, o) => a + o.price, 0);
  const codPending = orders.filter((o) => o.status === "accepted" || o.status === "picked").reduce((a, o) => a + o.price, 0);
  const activeN = orders.filter(isActive).length;

  const list = orders.filter((o) => {
    const f =
      filter === "all" ||
      (filter === "pending" && o.status === "pending") ||
      (filter === "active" && (o.status === "accepted" || o.status === "picked")) ||
      (filter === "delivered" && o.status === "delivered") ||
      (filter === "cancelled" && o.status === "cancelled");
    const s = q.trim().toLowerCase();
    const m = !s || [o.id, o.customerName, o.phone, o.driverName ?? ""].some((x) => x.toLowerCase().includes(s));
    return f && m;
  });

  const kpi = (icon: string, label: string, value: string, tone: string, sub?: string) => (
    <div className={`rounded-3xl p-4 ${tone}`}>
      <div className="text-2xl">{icon}</div>
      <div className="mt-2 text-2xl font-extrabold leading-tight">{value}</div>
      <div className="text-xs font-bold opacity-90">{label}</div>
      {sub && <div className="text-[10px] opacity-70">{sub}</div>}
    </div>
  );

  return (
    <div className="min-h-screen pb-10">
      <AppHeader
        title="لوحة الإدارة"
        subtitle="GoLink · باتنة وفسديس"
        icon="📊"
        onLogout={onLogout}
        right={
          <button onClick={() => setSettings(true)} className="rounded-xl bg-white/15 px-3 py-2 text-sm active:scale-95" aria-label="الربط">
            ⚙️
          </button>
        }
      />
      <div className="mx-auto max-w-md space-y-4 px-4 pt-4">
        <div className="grid grid-cols-2 gap-3">
          {kpi("🧾", "إجمالي الطلبات", String(orders.length), "bg-slate-900 text-white", `${activeN} قيد التنفيذ`)}
          {kpi("💰", `العمولات (${COMMISSION_RATE * 100}%)`, fmtDA(commissions), "bg-amber-500 text-white", `من ${delivered.length} طلب منجز`)}
          {kpi("💵", "COD المحصّل", fmtDA(codCollected), "bg-emerald-600 text-white", "نقداً عند التسليم")}
          {kpi("🛵", "COD قيد التحصيل", fmtDA(codPending), "bg-indigo-600 text-white", "طلبات في الطريق")}
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-800">مراقبة الطلبات</h2>
          <div className="flex gap-2">
            <button
              onClick={() => seed().forEach((o) => saveOrder(o))}
              className="rounded-xl bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-800 active:scale-95"
            >
              + بيانات تجريبية
            </button>
            {orders.length > 0 && (
              <button
                onClick={() => window.confirm("حذف كل الطلبات؟") && clearOrders()}
                className="rounded-xl bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 active:scale-95"
              >
                مسح
              </button>
            )}
          </div>
        </div>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 بحث: رقم الطلب، الزبون، الهاتف، السائق"
          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500"
        />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold ${filter === f.id ? "bg-teal-700 text-white" : "bg-white text-slate-600"}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-400">
            <div className="text-4xl">📭</div>
            <p className="mt-2 font-bold">لا توجد طلبات{orders.length === 0 ? " — جرّب «بيانات تجريبية»" : ""}</p>
          </div>
        ) : (
          list.map((o) => <OrderCard key={o.id} order={o} view="admin" />)
        )}

        <p className="text-center text-[11px] text-slate-400">
          مصدر البيانات: {mode === "cloud" ? "Supabase (Realtime)" : "التخزين المحلي"}
        </p>
      </div>
      {settings && <CloudSettings onClose={() => setSettings(false)} />}
    </div>
  );
}
