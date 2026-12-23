import { useState } from "react";
import { getCloudConfig, initCloud, saveCloudConfig, SQL_SETUP, useStore } from "../lib/store";

export default function CloudSettings({ onClose }: { onClose: () => void }) {
  const cfg = getCloudConfig();
  const { mode } = useStore();
  const [url, setUrl] = useState(cfg?.url ?? "");
  const [key, setKey] = useState(cfg?.key ?? "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const save = async () => {
    setBusy(true);
    saveCloudConfig(url.trim() && key.trim() ? { url: url.trim(), key: key.trim() } : null);
    await initCloud();
    setBusy(false);
  };

  const disconnect = async () => {
    setUrl("");
    setKey("");
    saveCloudConfig(null);
    await initCloud();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SETUP);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="fixed inset-0 z-[3000] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        className="pop max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">⚙️ ربط Supabase (اختياري)</h2>
          <button onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold">
            ✕
          </button>
        </div>
        <p className="mt-2 text-xs leading-6 text-slate-500">
          بدون ربط يعمل التطبيق بالكامل على التخزين المحلي (localStorage). عند الربط تُزامَن الطلبات بين الأجهزة لحظياً (Realtime).
        </p>

        <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs font-semibold">
          الحالة الحالية:{" "}
          <span className={mode === "cloud" ? "text-emerald-700" : mode === "cloud-error" ? "text-amber-700" : "text-slate-600"}>
            {mode === "cloud" ? "متصل بـ Supabase" : mode === "cloud-error" ? "تعذّر الاتصال — يعمل محلياً" : "وضع محلي"}
          </span>
        </div>

        <label className="mt-4 block text-xs font-bold text-slate-600">Project URL</label>
        <input
          dir="ltr"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://xxxx.supabase.co"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
        />
        <label className="mt-3 block text-xs font-bold text-slate-600">Anon key</label>
        <input
          dir="ltr"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="eyJhbGciOi..."
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
        />

        <div className="mt-4 flex gap-2">
          <button
            onClick={save}
            disabled={busy}
            className="flex-1 rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white active:scale-95 disabled:opacity-60"
          >
            {busy ? "جارٍ الاتصال…" : "حفظ واتصال"}
          </button>
          {cfg && (
            <button onClick={disconnect} className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 active:scale-95">
              فصل
            </button>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <h3 className="text-sm font-extrabold">SQL لإنشاء الجدول</h3>
          <button onClick={copy} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold">
            {copied ? "تم النسخ ✓" : "نسخ"}
          </button>
        </div>
        <pre dir="ltr" className="mt-2 overflow-x-auto rounded-2xl bg-slate-900 p-3 text-[11px] leading-5 text-emerald-200">
          {SQL_SETUP}
        </pre>
        <p className="mt-2 text-[11px] text-slate-400">⚠️ السياسة أعلاه مفتوحة للتجربة فقط. شدّدها قبل الإنتاج.</p>
      </div>
    </div>
  );
}
