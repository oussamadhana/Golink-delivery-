import type { ReactNode } from "react";
import type { Order, OrderStatus } from "../lib/types";
import { getService } from "../lib/geo";
import { fmtDA, fmtTime, STATUS_LABEL, STATUS_STYLE, timeAgo } from "../lib/format";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

const STEPS: { s: OrderStatus; t: string }[] = [
  { s: "pending", t: "تم الطلب" },
  { s: "accepted", t: "قبول السائق" },
  { s: "picked", t: "في الطريق" },
  { s: "delivered", t: "تم التسليم" },
];

export function StatusSteps({ status }: { status: OrderStatus }) {
  if (status === "cancelled") return <div className="rounded-xl bg-rose-50 p-2 text-center text-xs font-bold text-rose-700">تم إلغاء الطلب</div>;
  const idx = STEPS.findIndex((x) => x.s === status);
  return (
    <ol className="flex items-start">
      {STEPS.map((st, i) => (
        <li key={st.s} className="relative flex flex-1 flex-col items-center text-center">
          {i > 0 && <span className={`absolute top-3 right-1/2 h-0.5 w-full ${i <= idx ? "bg-teal-600" : "bg-slate-200"}`} />}
          <span
            className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
              i <= idx ? "bg-teal-600 text-white" : "bg-slate-200 text-slate-500"
            }`}
          >
            {i <= idx ? "✓" : i + 1}
          </span>
          <span className={`mt-1 text-[10px] font-semibold ${i <= idx ? "text-teal-800" : "text-slate-400"}`}>{st.t}</span>
        </li>
      ))}
    </ol>
  );
}

interface Props {
  order: Order;
  view: "customer" | "driver" | "admin";
  children?: ReactNode;
  extra?: ReactNode;
  showSteps?: boolean;
}

export default function OrderCard({ order, view, children, extra, showSteps }: Props) {
  const svc = getService(order.service);
  const active = order.status === "accepted" || order.status === "picked";
  const priceChanged = order.price !== order.suggested;
  return (
    <article className="pop rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-xl">{svc.icon}</span>
          <div>
            <div className="text-sm font-extrabold text-slate-900">{svc.label}</div>
            <div className="text-[11px] text-slate-400">
              #{order.id} · {timeAgo(order.createdAt)}
            </div>
          </div>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {showSteps && (
        <div className="mt-4">
          <StatusSteps status={order.status} />
        </div>
      )}

      <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3 text-xs">
        <div className="flex gap-2">
          <span className="font-bold text-teal-700">أ</span>
          <span className="text-slate-700">{order.pickup.label}</span>
        </div>
        {order.stops.map((s, i) => (
          <div key={i} className="flex gap-2">
            <span className="font-bold text-amber-600">{i + 1}</span>
            <span className="text-slate-700">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className="text-[11px] text-slate-400">
            {order.km.toFixed(1)} كم {order.routeSource === "estimate" ? "(تقديري)" : ""} · دفع عند التسليم (COD)
          </div>
          {priceChanged && <div className="text-[11px] text-slate-400 line-through">{fmtDA(order.suggested)}</div>}
        </div>
        <div className="text-xl font-extrabold text-teal-700">{fmtDA(order.price)}</div>
      </div>

      {(view !== "customer" || order.notes) && (
        <div className="mt-2 space-y-1 text-xs text-slate-600">
          {view !== "customer" && (
            <div>
              👤 {order.customerName} ·{" "}
              <a className="font-bold text-teal-700" href={`tel:${order.phone}`} dir="ltr">
                {order.phone}
              </a>
            </div>
          )}
          {order.notes && <div className="rounded-xl bg-amber-50 p-2 text-amber-900">📝 {order.notes}</div>}
        </div>
      )}

      {order.scheduledAt && <div className="mt-2 text-xs font-semibold text-indigo-700">⏰ مجدول: {fmtTime(order.scheduledAt)}</div>}

      {order.driverName && (
        <div className="mt-2 text-xs text-slate-600">
          🏍️ السائق: <b>{order.driverName}</b>
          {order.driverPhone && view === "customer" && (
            <>
              {" · "}
              <a className="font-bold text-teal-700" href={`tel:${order.driverPhone}`} dir="ltr">
                {order.driverPhone}
              </a>
            </>
          )}
        </div>
      )}

      {view === "customer" && active && (
        <div className="mt-3 rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50 p-3 text-center">
          <div className="text-[11px] font-semibold text-teal-800">رمز التسليم (OTP) — أعطه للسائق عند الاستلام فقط</div>
          <div className="mt-1 text-3xl font-extrabold tracking-[0.4em] text-teal-700" dir="ltr">
            {order.otp}
          </div>
        </div>
      )}

      {order.status === "delivered" && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 p-3">
          {order.proof && <img src={order.proof} alt="إثبات التسليم" className="h-16 w-16 rounded-xl object-cover" />}
          <div className="text-xs text-emerald-900">
            <div className="font-bold">✅ سُلّم {order.deliveredAt ? fmtTime(order.deliveredAt) : ""}</div>
            {order.commission != null && view !== "customer" && <div>عمولة المنصة: {fmtDA(order.commission)}</div>}
          </div>
        </div>
      )}

      {extra}
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
