import type { ReactNode } from "react";
import { useStore } from "../lib/store";

interface Props {
  title: string;
  subtitle?: string;
  icon: string;
  onLogout: () => void;
  right?: ReactNode;
}

export function ConnBadge() {
  const { mode } = useStore();
  const map = {
    local: { t: "وضع محلي", c: "bg-white/20 text-white" },
    cloud: { t: "● متصل (Supabase)", c: "bg-emerald-400/90 text-emerald-950" },
    "cloud-error": { t: "محلي (تعذّر الاتصال)", c: "bg-amber-300 text-amber-950" },
  } as const;
  const m = map[mode];
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.c}`}>{m.t}</span>;
}

export default function AppHeader({ title, subtitle, icon, onLogout, right }: Props) {
  return (
    <header className="sticky top-0 z-[1000] bg-gradient-to-l from-teal-700 to-teal-600 text-white shadow-md">
      <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 text-2xl">{icon}</div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-extrabold leading-tight">{title}</h1>
          <div className="mt-0.5 flex items-center gap-2">
            {subtitle && <span className="truncate text-xs text-teal-100">{subtitle}</span>}
            <ConnBadge />
          </div>
        </div>
        {right}
        <button
          onClick={onLogout}
          className="rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white active:scale-95"
          aria-label="تسجيل الخروج"
        >
          خروج ⎋
        </button>
      </div>
    </header>
  );
}
