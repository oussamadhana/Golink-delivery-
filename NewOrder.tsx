import { useEffect, useMemo, useState } from "react";
import MapView from "../components/MapView";
import { calcPrice, estimateRoute, getRoute, PLACES, SERVICES, getService, type RouteResult } from "../lib/geo";
import type { Order, Place, ServiceId } from "../lib/types";
import { fmtDA, newOtp, uid } from "../lib/format";
import { saveOrder } from "../lib/store";
import { lsSet } from "../lib/storage";

export interface Client {
  id: string;
  name: string;
  phone: string;
}

const NEGOS = [
  { v: -20, label: "-20%", hint: "أرخص" },
  { v: 0, label: "نفس السعر", hint: "عادل" },
  { v: 30, label: "+30%", hint: "أسرع" },
];

const tapLabel = (lat: number, lng: number) => `نقطة على الخريطة (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

export default function NewOrder({ client, onCreated, toast }: { client: Client; onCreated: (id: string) => void; toast: (m: string) => void }) {
  const [service, setService] = useState<ServiceId>("ride");
  const [pickup, setPickup] = useState<Place | null>(null);
  const [stops, setStops] = useState<Place[]>([]);
  const [mode, setMode] = useState<"pickup" | "stop">("pickup");
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routing, setRouting] = useState(false);
  const [nego, setNego] = useState(0);
  const [name, setName] = useState(client.name);
  const [phone, setPhone] = useState(client.phone);
  const [notes, setNotes] = useState("");
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  const svc = getService(service);

  // route + distance (instant Haversine estimate, then OSRM)
  useEffect(() => {
    if (!pickup || stops.length === 0) {
      setRoute(null);
      setRouting(false);
      return;
    }
    const pts = [pickup, ...stops];
    setRoute(estimateRoute(pts));
    setRouting(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      getRoute(pts, ctrl.signal)
        .then((r) => {
          if (!ctrl.signal.aborted) {
            setRoute(r);
            setRouting(false);
          }
        })
        .catch(() => setRouting(false));
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [pickup, stops]);

  const pricing = useMemo(() => (route ? calcPrice(service, route.km, stops.length) : null), [route, service, stops.length]);
  const offer = pricing ? Math.max(50, Math.round((pricing.price * (1 + nego / 100)) / 10) * 10) : 0;

  const place = (p: Place) => {
    if (mode === "pickup") {
      setPickup(p);
      setMode("stop");
    } else {
      setStops((s) => [...s, p].slice(0, 5));
    }
  };

  const onTap = (lat: number, lng: number) => place({ lat, lng, label: tapLabel(lat, lng) });

  const locate = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return toast("الموقع غير مدعوم على هذا الجهاز");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickup({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "موقعي الحالي" });
        setMode("stop");
      },
      () => toast("تعذّر تحديد موقعك، اضغط على الخريطة"),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const submit = async () => {
    setErr("");
    if (!pickup) return setErr("حدّد نقطة الانطلاق على الخريطة");
    if (stops.length === 0) return setErr("أضف وجهة واحدة على الأقل");
    if (!route || !pricing) return setErr("لم يتم حساب السعر بعد");
    if (name.trim().length < 2) return setErr("أدخل اسمك");
    if (phone.replace(/\D/g, "").length < 9) return setErr("أدخل رقم هاتف صحيح");
    let scheduledAt: number | null = null;
    if (later) {
      const ts = when ? new Date(when).getTime() : NaN;
      if (!Number.isFinite(ts) || ts < Date.now()) return setErr("اختر وقتاً مستقبلياً صحيحاً");
      scheduledAt = ts;
    }
    setSending(true);
    const order: Order = {
      id: uid("GL"),
      createdAt: Date.now(),
      clientId: client.id,
      customerName: name.trim(),
      phone: phone.trim(),
      service,
      pickup,
      stops,
      km: route.km,
      routeSource: route.source,
      suggested: pricing.price,
      price: offer,
      nego,
      payment: "COD",
      notes: notes.trim(),
      scheduledAt,
      status: "pending",
      otp: newOtp(),
    };
    lsSet("golink.client", { ...client, name: order.customerName, phone: order.phone });
    await saveOrder(order);
    setSending(false);
    setPickup(null);
    setStops([]);
    setMode("pickup");
    setNotes("");
    setNego(0);
    setLater(false);
    setWhen("");
    toast("تم إرسال طلبك ✅");
    onCreated(order.id);
  };

  const chip = "whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 active:scale-95";

  return (
    <div className="space-y-4">
      {/* services */}
      <section>
        <h2 className="mb-2 text-sm font-extrabold text-slate-800">1 · اختر الخدمة</h2>
        <div className="grid grid-cols-5 gap-2">
          {SERVICES.map((s) => (
            <button
              key={s.id}
              onClick={() => setService(s.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-3 text-center transition active:scale-95 ${
                service === s.id ? "border-teal-600 bg-teal-50 shadow-sm" : "border-transparent bg-white"
              }`}
            >
              <span className="text-2xl">{s.icon}</span>
              <span className={`text-[11px] font-bold leading-tight ${service === s.id ? "text-teal-800" : "text-slate-600"}`}>{s.short}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs text-slate-500">
          {svc.icon} <b className="text-slate-700">{svc.label}</b> — {svc.desc}
        </p>
      </section>

      {/* map */}
      <section>
        <h2 className="mb-2 text-sm font-extrabold text-slate-800">2 · حدّد المسار</h2>
        <div className="mb-2 flex gap-2">
          <button
            onClick={() => setMode("pickup")}
            className={`flex-1 rounded-xl py-2 text-xs font-bold ${mode === "pickup" ? "bg-teal-700 text-white" : "bg-white text-slate-600"}`}
          >
            📍 نقطة الانطلاق
          </button>
          <button
            onClick={() => setMode("stop")}
            className={`flex-1 rounded-xl py-2 text-xs font-bold ${mode === "stop" ? "bg-amber-500 text-white" : "bg-white text-slate-600"}`}
          >
            🏁 إضافة وجهة/محطة
          </button>
          <button onClick={locate} className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600" aria-label="موقعي">
            🎯
          </button>
        </div>
        <MapView pickup={pickup} stops={stops} line={route?.line ?? null} onTap={onTap} height={290} />
        <p className="mt-1.5 text-[11px] text-slate-400">
          اضغط على الخريطة لوضع {mode === "pickup" ? "نقطة الانطلاق" : "وجهة جديدة"} (حتى 5 محطات)
        </p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {PLACES.map((p) => (
            <button key={p.label} onClick={() => place(p)} className={chip}>
              {p.label}
            </button>
          ))}
        </div>

        {(pickup || stops.length > 0) && (
          <div className="mt-3 space-y-1.5 rounded-2xl bg-white p-3 text-xs">
            {pickup && (
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-[10px] font-bold text-white">أ</span>
                <span className="flex-1 truncate text-slate-700">{pickup.label}</span>
                <button onClick={() => { setPickup(null); setMode("pickup"); }} className="text-rose-500 font-bold">حذف</button>
              </div>
            )}
            {stops.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">{i + 1}</span>
                <span className="flex-1 truncate text-slate-700">{s.label}</span>
                <button onClick={() => setStops((a) => a.filter((_, j) => j !== i))} className="text-rose-500 font-bold">
                  حذف
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* price */}
      <section className="rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-sm font-extrabold text-slate-800">3 · السعر والتفاوض</h2>
        {!pricing || !route ? (
          <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-400">حدّد الانطلاق والوجهة ليُحسب السعر تلقائياً</p>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-2xl bg-teal-50 p-3">
              <div>
                <div className="text-[11px] font-semibold text-teal-800">
                  المسافة {route.km.toFixed(1)} كم {route.source === "osrm" ? "· OSRM" : "· تقدير تقريبي"}
                  {routing && " · يحسب…"}
                </div>
                <div className="text-xs text-slate-500">السعر المقترح</div>
              </div>
              <div className="text-2xl font-extrabold text-teal-700">{fmtDA(pricing.price)}</div>
            </div>
            <ul className="mt-2 space-y-0.5 text-[11px] text-slate-500">
              {pricing.lines.map((l) => (
                <li key={l.label} className="flex justify-between">
                  <span>{l.label}</span>
                  <span>{fmtDA(l.value)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {NEGOS.map((n) => (
                <button
                  key={n.v}
                  onClick={() => setNego(n.v)}
                  className={`rounded-2xl border-2 py-2.5 text-center active:scale-95 ${
                    nego === n.v ? "border-teal-600 bg-teal-50" : "border-slate-100 bg-slate-50"
                  }`}
                >
                  <div className={`text-sm font-extrabold ${nego === n.v ? "text-teal-800" : "text-slate-700"}`}>{n.label}</div>
                  <div className="text-[10px] text-slate-400">{n.hint}</div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
              <span className="text-xs font-semibold">عرضك للسائق · دفع عند التسليم 💵</span>
              <span className="text-xl font-extrabold">{fmtDA(offer)}</span>
            </div>
          </>
        )}
      </section>

      {/* details */}
      <section className="space-y-3 rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="text-sm font-extrabold text-slate-800">4 · تفاصيل الطلب</h2>
        <div className="grid grid-cols-2 gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="الاسم"
            className="rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-teal-500"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="الهاتف"
            inputMode="tel"
            dir="ltr"
            className="rounded-xl border border-slate-200 px-3 py-3 text-right text-sm outline-none focus:border-teal-500"
          />
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="ملاحظات (مثال: الطابق الثالث، رقم الطرد، اسم الوكالة…)"
          className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-teal-500"
        />
        <div className="flex gap-2">
          <button onClick={() => setLater(false)} className={`flex-1 rounded-xl py-2.5 text-xs font-bold ${!later ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-600"}`}>
            ⚡ الآن
          </button>
          <button onClick={() => setLater(true)} className={`flex-1 rounded-xl py-2.5 text-xs font-bold ${later ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>
            ⏰ جدولة لوقت لاحق
          </button>
        </div>
        {later && (
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            dir="ltr"
            className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"
          />
        )}
        {err && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{err}</p>}
        <button
          onClick={submit}
          disabled={sending}
          className="w-full rounded-2xl bg-gradient-to-l from-teal-700 to-emerald-600 py-4 text-base font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-60"
        >
          {sending ? "جارٍ الإرسال…" : offer ? `اطلب الآن · ${fmtDA(offer)}` : "اطلب الآن"}
        </button>
      </section>
    </div>
  );
}
