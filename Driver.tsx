import { useMemo, useRef, useState } from "react";
import AppHeader from "../components/AppHeader";
import OrderCard from "../components/OrderCard";
import { useToast } from "../components/Toast";
import { useStore, saveOrder } from "../lib/store";
import { useWallet } from "../lib/wallet";
import { COMMISSION_RATE, haversine, PLACES } from "../lib/geo";
import { compressImage, fmtDA, fmtTime } from "../lib/format";
import { lsGet, lsSet } from "../lib/storage";
import type { DriverInfo, Order, Place } from "../lib/types";

type Tab = "orders" | "wallet" | "calc";

const commissionOf = (price: number) => Math.round(price * COMMISSION_RATE);

export default function Driver({ driver, onLogout }: { driver: DriverInfo; onLogout: () => void }) {
  const { orders } = useStore();
  const wallet = useWallet(driver.id);
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("orders");
  const [available, setAvailable] = useState<boolean>(() => lsGet(`golink.avail.${driver.id}`, true));
  const [homeMode, setHomeMode] = useState(false);
  const [home, setHome] = useState<Place>(() => lsGet<Place>("golink.home", PLACES[0]));

  const setAvail = (v: boolean) => {
    setAvailable(v);
    lsSet(`golink.avail.${driver.id}`, v);
  };

  const mine = orders.filter((o) => o.driverId === driver.id);
  const active = mine.find((o) => o.status === "accepted" || o.status === "picked");
  const history = mine.filter((o) => o.status === "delivered");
  const busy = !!active;
  const statusOn = available && !busy;

  const pending = useMemo(() => {
    const list = orders.filter((o) => o.status === "pending");
    if (!homeMode) return list.map((o) => ({ o, d: null as number | null }));
    return list
      .map((o) => ({ o, d: haversine(home, o.stops[o.stops.length - 1]) }))
      .filter((x) => x.d <= 4)
      .sort((a, b) => a.d - b.d);
  }, [orders, homeMode, home]);

  const accept = async (o: Order) => {
    if (!available) return toast.show("أنت في وضع «مشغول» — فعّل «متاح» أولاً");
    if (busy) return toast.show("أنهِ طلبك الحالي أولاً");
    const fee = commissionOf(o.price);
    if (wallet.balance < fee) return toast.show(`رصيدك لا يكفي للعمولة (${fmtDA(fee)}) — اشحن محفظتك`);
    await saveOrder({
      ...o,
      status: "accepted",
      driverId: driver.id,
      driverName: driver.name,
      driverPhone: driver.phone,
      acceptedAt: Date.now(),
    });
    toast.show("تم قبول الطلب ✅");
  };

  const start = (o: Order) => saveOrder({ ...o, status: "picked", pickedAt: Date.now() });

  const deliver = async (o: Order, proof: string) => {
    const fee = commissionOf(o.price);
    await saveOrder({ ...o, status: "delivered", deliveredAt: Date.now(), proof, commission: fee });
    wallet.add(-fee, `عمولة 15% · ${o.id}`);
    toast.show(`تم التسليم 🎉 صافيك ${fmtDA(o.price - fee)}`);
  };

  const useMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return toast.show("الموقع غير مدعوم");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pl = { lat: p.coords.latitude, lng: p.coords.longitude, label: "موقعي الحالي" };
        setHome(pl);
        lsSet("golink.home", pl);
      },
      () => toast.show("تعذّر تحديد الموقع"),
      { timeout: 8000 }
    );
  };

  const tabBtn = (t: Tab, label: string) => (
    <button
      onClick={() => setTab(t)}
      className={`rounded-xl py-2.5 text-sm font-extrabold transition ${tab === t ? "bg-white text-amber-700 shadow" : "text-slate-500"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="min-h-screen pb-10">
      <AppHeader title={driver.name} subtitle={statusOn ? "متاح للطلبات" : busy ? "في مهمة" : "مشغول"} icon="🏍️" onLogout={onLogout} />
      <div className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {/* availability + wallet */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setAvail(!available)}
            className={`rounded-3xl p-4 text-right shadow-sm active:scale-95 ${available ? "bg-emerald-500 text-white" : "bg-slate-300 text-slate-700"}`}
          >
            <div className="text-[11px] font-semibold opacity-80">حالتي</div>
            <div className="mt-1 text-lg font-extrabold">{available ? "🟢 متاح" : "🔴 مشغول"}</div>
            <div className="text-[10px] opacity-80">اضغط للتبديل</div>
          </button>
          <button onClick={() => setTab("wallet")} className="rounded-3xl bg-slate-900 p-4 text-right text-white shadow-sm active:scale-95">
            <div className="text-[11px] font-semibold text-slate-400">المحفظة</div>
            <div className="mt-1 text-lg font-extrabold">{fmtDA(wallet.balance)}</div>
            <div className="text-[10px] text-slate-400">عمولة {COMMISSION_RATE * 100}%</div>
          </button>
        </div>

        <div className="grid grid-cols-3 rounded-2xl bg-slate-200/70 p-1">
          {tabBtn("orders", "الطلبات")}
          {tabBtn("wallet", "المحفظة")}
          {tabBtn("calc", "الحاسبة")}
        </div>

        {tab === "orders" && (
          <>
            {active && <ActiveOrder order={active} onStart={start} onDeliver={deliver} toast={toast.show} />}

            {/* heading home */}
            <div className={`rounded-3xl p-4 ${homeMode ? "bg-indigo-600 text-white" : "bg-white"}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-extrabold">🏠 في طريقي للدار</div>
                  <div className={`text-[11px] ${homeMode ? "text-indigo-100" : "text-slate-400"}`}>أظهر فقط الطلبات التي وجهتها قرب بيتك (≤ 4 كم)</div>
                </div>
                <button
                  onClick={() => setHomeMode(!homeMode)}
                  role="switch"
                  aria-checked={homeMode}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${homeMode ? "bg-white/40" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${homeMode ? "right-0.5" : "right-[22px]"}`} />
                </button>
              </div>
              {homeMode && (
                <div className="mt-3 flex gap-2">
                  <select
                    value={PLACES.find((p) => p.label === home.label)?.label ?? ""}
                    onChange={(e) => {
                      const p = PLACES.find((x) => x.label === e.target.value);
                      if (p) {
                        setHome(p);
                        lsSet("golink.home", p);
                      }
                    }}
                    className="flex-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800"
                  >
                    <option value="" disabled>
                      {home.label}
                    </option>
                    {PLACES.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <button onClick={useMyLocation} className="rounded-xl bg-white/20 px-3 py-2 text-xs font-bold">
                    🎯 موقعي
                  </button>
                </div>
              )}
            </div>

            <h2 className="text-sm font-extrabold text-slate-800">
              طلبات متاحة <span className="text-slate-400">({pending.length})</span>
            </h2>
            {pending.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-400">
                <div className="text-4xl">😴</div>
                <p className="mt-2 font-bold">{homeMode ? "لا توجد طلبات قرب بيتك الآن" : "لا توجد طلبات حالياً"}</p>
              </div>
            ) : (
              pending.map(({ o, d }) => {
                const fee = commissionOf(o.price);
                return (
                  <OrderCard
                    key={o.id}
                    order={o}
                    view="driver"
                    extra={
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                        <div className="rounded-xl bg-slate-50 p-2">
                          <div className="text-slate-400">العمولة</div>
                          <div className="font-extrabold text-rose-600">-{fmtDA(fee)}</div>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-2">
                          <div className="text-slate-400">صافيك</div>
                          <div className="font-extrabold text-emerald-700">{fmtDA(o.price - fee)}</div>
                        </div>
                        <div className="rounded-xl bg-indigo-50 p-2">
                          <div className="text-slate-400">{d != null ? "من بيتك" : "عرض الزبون"}</div>
                          <div className="font-extrabold text-indigo-700">{d != null ? `${d.toFixed(1)} كم` : o.nego === 0 ? "نفس السعر" : `${o.nego > 0 ? "+" : ""}${o.nego}%`}</div>
                        </div>
                      </div>
                    }
                  >
                    <button
                      onClick={() => accept(o)}
                      disabled={!available || busy}
                      className="flex-1 rounded-2xl bg-amber-500 py-3 text-sm font-extrabold text-white active:scale-95 disabled:bg-slate-300"
                    >
                      قبول الطلب
                    </button>
                  </OrderCard>
                );
              })
            )}
          </>
        )}

        {tab === "wallet" && (
          <>
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-700 p-5 text-white">
              <div className="text-xs text-slate-300">الرصيد الحالي</div>
              <div className="mt-1 text-4xl font-extrabold">{fmtDA(wallet.balance)}</div>
              <button
                onClick={() => {
                  wallet.add(1000, "شحن المحفظة");
                  toast.show("تمت إضافة 1000 دج");
                }}
                className="mt-4 w-full rounded-2xl bg-amber-500 py-3 text-sm font-extrabold active:scale-95"
              >
                ➕ شحن 1000 دج
              </button>
              <p className="mt-2 text-[11px] text-slate-400">تُخصم عمولة 15% من المحفظة عند كل تسليم. (الشحن هنا تجريبي)</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-white p-3">
                <div className="text-[11px] text-slate-400">طلبات منجزة</div>
                <div className="text-xl font-extrabold text-slate-800">{history.length}</div>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <div className="text-[11px] text-slate-400">صافي أرباحك</div>
                <div className="text-xl font-extrabold text-emerald-700">{fmtDA(history.reduce((a, o) => a + o.price - (o.commission ?? 0), 0))}</div>
              </div>
            </div>
            <h2 className="text-sm font-extrabold text-slate-800">سجل العمليات</h2>
            <div className="divide-y divide-slate-100 rounded-3xl bg-white">
              {wallet.txs.map((t) => (
                <div key={t.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="text-xs font-bold text-slate-700">{t.label}</div>
                    <div className="text-[10px] text-slate-400">{fmtTime(t.t)}</div>
                  </div>
                  <div className={`text-sm font-extrabold ${t.amount >= 0 ? "text-emerald-600" : "text-rose-600"}`} dir="ltr">
                    {t.amount >= 0 ? "+" : ""}
                    {fmtDA(t.amount)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "calc" && <Calculator initialPrice={active?.price} initialKm={active?.km} />}
      </div>
      {toast.node}
    </div>
  );
}

/* ---------- active order + proof of delivery ---------- */
function ActiveOrder({
  order,
  onStart,
  onDeliver,
  toast,
}: {
  order: Order;
  onStart: (o: Order) => void;
  onDeliver: (o: Order, proof: string) => Promise<void>;
  toast: (m: string) => void;
}) {
  const [proof, setProof] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      setProof(await compressImage(f));
    } catch {
      toast("تعذّر قراءة الصورة");
    }
  };

  const confirm = async () => {
    setErr("");
    if (!proof) return setErr("التقط صورة إثبات التسليم");
    if (otp !== order.otp) return setErr("رمز OTP غير صحيح — اطلبه من الزبون");
    setBusy(true);
    await onDeliver(order, proof);
    setBusy(false);
  };

  const nav = `https://www.google.com/maps/dir/?api=1&destination=${
    order.status === "accepted" ? order.pickup.lat + "," + order.pickup.lng : order.stops[0].lat + "," + order.stops[0].lng
  }`;

  return (
    <div className="space-y-2">
      <div className="px-1 text-sm font-extrabold text-amber-700">🔥 مهمتك الحالية</div>
      <OrderCard order={order} view="driver" showSteps>
        <a href={nav} target="_blank" rel="noreferrer" className="flex-1 rounded-xl bg-sky-50 py-2.5 text-center text-xs font-bold text-sky-800">
          🧭 التنقّل
        </a>
        <a href={`tel:${order.phone}`} className="flex-1 rounded-xl bg-emerald-50 py-2.5 text-center text-xs font-bold text-emerald-800">
          📞 اتصال
        </a>
      </OrderCard>

      {order.status === "accepted" ? (
        <button onClick={() => onStart(order)} className="w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white active:scale-95">
          📦 استلمت — ابدأ الرحلة
        </button>
      ) : (
        <div className="space-y-3 rounded-3xl border-2 border-emerald-200 bg-white p-4">
          <div className="text-sm font-extrabold text-slate-800">إثبات التسليم</div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {proof ? (
            <div className="relative">
              <img src={proof} alt="إثبات" className="h-40 w-full rounded-2xl object-cover" />
              <button onClick={() => fileRef.current?.click()} className="absolute bottom-2 left-2 rounded-lg bg-black/60 px-3 py-1 text-xs font-bold text-white">
                إعادة التقاط
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-300 py-6 text-slate-500 active:scale-95"
            >
              <span className="text-3xl">📷</span>
              <span className="text-xs font-bold">التقط صورة التسليم</span>
            </button>
          )}
          <div>
            <label className="text-xs font-bold text-slate-600">رمز OTP من الزبون (4 أرقام)</label>
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              dir="ltr"
              placeholder="••••"
              className="mt-1 w-full rounded-xl border border-slate-200 py-3 text-center text-2xl font-extrabold tracking-[0.5em] outline-none focus:border-emerald-500"
            />
          </div>
          {err && <p className="rounded-xl bg-rose-50 p-2.5 text-xs font-bold text-rose-700">{err}</p>}
          <button
            onClick={confirm}
            disabled={busy || !proof || otp.length < 4}
            className="w-full rounded-2xl bg-emerald-600 py-3.5 text-sm font-extrabold text-white active:scale-95 disabled:bg-slate-300"
          >
            ✅ تأكيد التسليم وقبض {fmtDA(order.price)}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- net profit calculator ---------- */
function Calculator({ initialPrice, initialKm }: { initialPrice?: number; initialKm?: number }) {
  const [price, setPrice] = useState(String(initialPrice ?? 500));
  const [km, setKm] = useState(String(initialKm ? initialKm.toFixed(1) : 5));
  const [fuel, setFuel] = useState("8");
  const [other, setOther] = useState("0");

  const p = Number(price) || 0;
  const fee = commissionOf(p);
  const fuelCost = (Number(km) || 0) * (Number(fuel) || 0);
  const net = p - fee - fuelCost - (Number(other) || 0);

  const field = (label: string, v: string, set: (s: string) => void, unit: string) => (
    <label className="block">
      <span className="text-xs font-bold text-slate-600">{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-white px-3 focus-within:border-amber-500">
        <input value={v} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" dir="ltr" className="w-full bg-transparent py-3 text-right text-sm font-bold outline-none" />
        <span className="mr-2 text-xs text-slate-400">{unit}</span>
      </div>
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 rounded-3xl bg-slate-100 p-4">
        {field("سعر الطلب", price, setPrice, "دج")}
        {field("المسافة", km, setKm, "كم")}
        {field("وقود / كم", fuel, setFuel, "دج")}
        {field("مصاريف أخرى", other, setOther, "دج")}
      </div>
      <div className="space-y-2 rounded-3xl bg-white p-4 text-sm">
        <Row l="سعر الطلب" v={fmtDA(p)} />
        <Row l={`عمولة المنصة ${COMMISSION_RATE * 100}%`} v={`-${fmtDA(fee)}`} neg />
        <Row l="تكلفة الوقود" v={`-${fmtDA(fuelCost)}`} neg />
        <Row l="مصاريف أخرى" v={`-${fmtDA(Number(other) || 0)}`} neg />
        <div className={`mt-2 flex items-center justify-between rounded-2xl p-4 ${net >= 0 ? "bg-emerald-600" : "bg-rose-600"} text-white`}>
          <span className="font-bold">صافي الربح</span>
          <span className="text-2xl font-extrabold">{fmtDA(net)}</span>
        </div>
      </div>
    </div>
  );
}

function Row({ l, v, neg }: { l: string; v: string; neg?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{l}</span>
      <span className={`font-bold ${neg ? "text-rose-600" : "text-slate-800"}`}>{v}</span>
    </div>
  );
}
