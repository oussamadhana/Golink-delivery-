import type { Place, ServiceId } from "./types";

export const COMMISSION_RATE = 0.15;
export const BATNA_CENTER = { lat: 35.5559, lng: 6.1741 };

export interface ServiceDef {
  id: ServiceId;
  label: string;
  short: string;
  icon: string;
  desc: string;
  base: number;
  perKm: number;
  min: number;
  extra?: { label: string; value: number };
}

export const SERVICES: ServiceDef[] = [
  { id: "ride", label: "كورس / توصيل", short: "كورس", icon: "🛵", desc: "توصيل شخص أو طلب صغير بالموطور", base: 100, perKm: 35, min: 150 },
  { id: "agency", label: "كولي من وكالة", short: "وكالة", icon: "📦", desc: "استلام طرد من وكالة شحن وإيصاله", base: 150, perKm: 40, min: 200 },
  { id: "wholesale", label: "سلع الجملة", short: "جملة", icon: "🛒", desc: "جلب سلع من تجار الجملة", base: 250, perKm: 50, min: 300 },
  { id: "heavy", label: "نقل سلع كبار", short: "كبار", icon: "🚚", desc: "أثاث، أجهزة وحمولات ثقيلة", base: 800, perKm: 120, min: 1000 },
  {
    id: "rdv",
    label: "مواعيد / رونديفو",
    short: "رونديفو",
    icon: "📅",
    desc: "سائق يوصلك لموعدك وينتظرك",
    base: 150,
    perKm: 35,
    min: 300,
    extra: { label: "رسوم الانتظار", value: 150 },
  },
];

export const getService = (id: ServiceId) => SERVICES.find((s) => s.id === id) ?? SERVICES[0];

export const PLACES: Place[] = [
  { label: "وسط باتنة", lat: 35.5559, lng: 6.1741 },
  { label: "الحي الإداري", lat: 35.5475, lng: 6.1655 },
  { label: "جامعة باتنة 1", lat: 35.5305, lng: 6.1668 },
  { label: "طريق فسديس", lat: 35.5705, lng: 6.2455 },
  { label: "فسديس (الوسط)", lat: 35.5995, lng: 6.3195 },
];

export const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}

export interface RouteResult {
  km: number;
  line: [number, number][];
  source: "osrm" | "estimate";
}

/** Fallback: Haversine along the chain of points × 1.3 road factor */
export function estimateRoute(points: Place[]): RouteResult {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversine(points[i - 1], points[i]);
  return { km: km * 1.3, line: points.map((p) => [p.lat, p.lng] as [number, number]), source: "estimate" };
}

/** OSRM public demo server with a hard timeout; falls back to Haversine on any failure. */
export async function getRoute(points: Place[], signal?: AbortSignal): Promise<RouteResult> {
  if (points.length < 2) return estimateRoute(points);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const coords = points.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error("osrm http " + res.status);
    const json = await res.json();
    const route = json?.routes?.[0];
    if (json?.code !== "Ok" || !route) throw new Error("osrm no route");
    const line: [number, number][] = (route.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]);
    return { km: route.distance / 1000, line, source: "osrm" };
  } catch {
    return estimateRoute(points);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export interface PriceLine {
  label: string;
  value: number;
}

export function calcPrice(service: ServiceId, km: number, stopsCount: number) {
  const s = getService(service);
  const lines: PriceLine[] = [
    { label: "فتح الطلب", value: s.base },
    { label: `المسافة (${km.toFixed(1)} كم)`, value: km * s.perKm },
  ];
  if (s.extra) lines.push({ label: s.extra.label, value: s.extra.value });
  if (stopsCount > 1) lines.push({ label: `محطات إضافية (${stopsCount - 1})`, value: (stopsCount - 1) * 50 });
  const raw = lines.reduce((a, l) => a + l.value, 0);
  const price = Math.max(s.min, Math.round(raw / 10) * 10);
  return { price, lines };
}
