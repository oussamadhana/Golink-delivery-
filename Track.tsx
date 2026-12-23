import { StatusSteps, StatusBadge } from "../components/OrderCard";
import { useStore } from "../lib/store";
import { getService } from "../lib/geo";
import { fmtDA } from "../lib/format";

export default function Track({ id, onBack }: { id: string; onBack: () => void }) {
  const { orders } = useStore();
  const order = orders.find((o) => o.id === id);

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-700 to-teal-600 p-5">
      <div className="mx-auto max-w-md">
        <div className="mb-4 text-center text-white">
          <div className="text-4xl">🛵</div>
          <h1 className="text-2xl font-extrabold">تتبّع الطلب</h1>
          <p className="text-xs text-teal-100">#{id}</p>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-xl">
          {!order ? (
            <div className="text-center">
              <div className="text-4xl">🔍</div>
              <p className="mt-2 text-sm font-bold text-slate-700">لم يتم العثور على الطلب</p>
              <p className="mt-1 text-xs text-slate-400">التتبع بين الأجهزة يتطلب تفعيل الربط مع Supabase.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-extrabold">
                  <span className="text-2xl">{getService(order.service).icon}</span>
                  {getService(order.service).label}
                </div>
                <StatusBadge status={order.status} />
              </div>
              <StatusSteps status={order.status} />
              <div className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
                <div>من: {order.pickup.label}</div>
                <div>إلى: {order.stops[order.stops.length - 1]?.label}</div>
                <div className="mt-1 font-bold text-teal-700">
                  {order.km.toFixed(1)} كم · {fmtDA(order.price)}
                </div>
              </div>
              {order.driverName && <div className="text-sm">🏍️ السائق: <b>{order.driverName}</b></div>}
            </div>
          )}
        </div>
        <button onClick={onBack} className="mt-4 w-full rounded-2xl bg-white/15 py-3 text-sm font-bold text-white active:scale-95">
          فتح التطبيق
        </button>
      </div>
    </div>
  );
}
