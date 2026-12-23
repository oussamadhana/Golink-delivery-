import { useState } from "react";
import type { Session } from "../lib/types";
import { lsGet, lsSet } from "../lib/storage";
import { uid } from "../lib/format";
import CloudSettings from "../components/CloudSettings";
import { ConnBadge } from "../components/AppHeader";

const ADMIN_PIN = "1234";

export default function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [open, setOpen] = useState<"driver" | "admin" | null>(null);
  const saved = lsGet<{ id: string; name: string; phone: string } | null>("golink.driver", null);
  const [name, setName] = useState(saved?.name ?? "");
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [settings, setSettings] = useState(false);

  const loginDriver = () => {
    if (name.trim().length < 2) return setErr("أدخل اسمك");
    if (phone.replace(/\D/g, "").length < 9) return setErr("أدخل رقم هاتف صحيح");
    const driver = { id: saved?.id ?? uid("D"), name: name.trim(), phone: phone.trim() };
    lsSet("golink.driver", driver);
    onLogin({ role: "driver", driver });
  };

  const loginAdmin = () => {
    if (pin !== ADMIN_PIN) return setErr("الرمز غير صحيح");
    onLogin({ role: "admin" });
  };

  const toggle = (r: "driver" | "admin") => {
    setErr("");
    setOpen(open === r ? null : r);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-700 via-teal-600 to-emerald-500">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 pb-6 pt-8">
        <div className="flex items-center justify-between">
          <ConnBadge />
          <button
            onClick={() => setSettings(true)}
            className="rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white active:scale-95"
            aria-label="إعدادات الربط"
          >
            ⚙️ الربط
          </button>
        </div>

        <div className="mt-8 text-center text-white">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] bg-white shadow-2xl">
            <span className="text-5xl">🛵</span>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight">GoLink</h1>
          <p className="text-sm font-semibold text-teal-100">Moto-Link · باتنة وفسديس</p>
          <p className="mt-3 text-sm text-teal-50/90">توصيل، كولي، سلع، ونقل… بسعر تتفاوض عليه أنت.</p>
        </div>

        <div className="mt-8 space-y-3">
          <p className="text-center text-xs font-bold text-teal-100">اختر دخولك</p>

          <button
            onClick={() => onLogin({ role: "customer" })}
            className="flex w-full items-center gap-4 rounded-3xl bg-white p-4 text-right shadow-lg active:scale-[0.98]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-3xl">🙋</span>
            <span className="flex-1">
              <span className="block text-lg font-extrabold text-slate-900">أنا زبون</span>
              <span className="block text-xs text-slate-500">اطلب خدمة وتتبّعها لحظة بلحظة</span>
            </span>
            <span className="text-2xl text-teal-600">‹</span>
          </button>

          <div className="rounded-3xl bg-white shadow-lg">
            <button onClick={() => toggle("driver")} className="flex w-full items-center gap-4 p-4 text-right active:scale-[0.99]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-3xl">🏍️</span>
              <span className="flex-1">
                <span className="block text-lg font-extrabold text-slate-900">أنا سائق</span>
                <span className="block text-xs text-slate-500">استقبل الطلبات واربح، المحفظة والعمولة 15%</span>
              </span>
              <span className={`text-2xl text-amber-500 transition-transform ${open === "driver" ? "-rotate-90" : ""}`}>‹</span>
            </button>
            {open === "driver" && (
              <div className="pop space-y-2 px-4 pb-4">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم"
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-teal-500"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="رقم الهاتف"
                  inputMode="tel"
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-right text-sm outline-none focus:border-teal-500"
                />
                {err && <p className="text-xs font-bold text-rose-600">{err}</p>}
                <button onClick={loginDriver} className="w-full rounded-2xl bg-amber-500 py-3 font-bold text-white active:scale-95">
                  دخول السائق
                </button>
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-white shadow-lg">
            <button onClick={() => toggle("admin")} className="flex w-full items-center gap-4 p-4 text-right active:scale-[0.99]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-3xl">📊</span>
              <span className="flex-1">
                <span className="block text-lg font-extrabold text-slate-900">الإدارة</span>
                <span className="block text-xs text-slate-500">مؤشرات الأداء ومراقبة كل الطلبات</span>
              </span>
              <span className={`text-2xl text-slate-500 transition-transform ${open === "admin" ? "-rotate-90" : ""}`}>‹</span>
            </button>
            {open === "admin" && (
              <div className="pop space-y-2 px-4 pb-4">
                <input
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="الرمز السري"
                  type="password"
                  inputMode="numeric"
                  dir="ltr"
                  onKeyDown={(e) => e.key === "Enter" && loginAdmin()}
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-center text-sm tracking-widest outline-none focus:border-teal-500"
                />
                {err && <p className="text-xs font-bold text-rose-600">{err}</p>}
                <button onClick={loginAdmin} className="w-full rounded-2xl bg-slate-800 py-3 font-bold text-white active:scale-95">
                  دخول الإدارة
                </button>
                <p className="text-center text-[11px] text-slate-400">رمز التجربة: 1234</p>
              </div>
            )}
          </div>
        </div>

        <p className="mt-auto pt-8 text-center text-[11px] text-teal-100/80">GoLink © 2026 · يمكن تثبيته كتطبيق على هاتفك</p>
      </div>
      {settings && <CloudSettings onClose={() => setSettings(false)} />}
    </div>
  );
}
