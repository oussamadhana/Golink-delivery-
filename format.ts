import type { Order, OrderStatus } from "./types";

export const fmtDA = (n: number) =>
  `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} دج`;

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "بانتظار سائق",
  accepted: "تم القبول",
  picked: "في الطريق",
  delivered: "تم التسليم",
  cancelled: "ملغى",
};

export const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-sky-100 text-sky-800",
  picked: "bg-indigo-100 text-indigo-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-rose-100 text-rose-800",
};

export const isActive = (o: Order) => o.status === "pending" || o.status === "accepted" || o.status === "picked";

export function fmtTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString("fr-DZ", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function timeAgo(ts: number): string {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 1) return "الآن";
  if (m < 60) return `منذ ${m} د`;
  const h = Math.round(m / 60);
  if (h < 24) return `منذ ${h} سا`;
  return `منذ ${Math.round(h / 24)} يوم`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

export const newOtp = () => String(Math.floor(1000 + Math.random() * 9000));

export function trackUrl(id: string): string {
  if (typeof window === "undefined") return `#track=${id}`;
  return `${window.location.origin}${window.location.pathname}#track=${id}`;
}

export async function shareTracking(order: Order): Promise<string> {
  const url = trackUrl(order.id);
  const text = `تتبّع طلبي ${order.id} على GoLink`;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title: "GoLink", text, url });
      return "تمت المشاركة";
    }
  } catch {
    /* user cancelled or unsupported → fall through to clipboard */
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "تم نسخ رابط التتبع";
  } catch {
    return url;
  }
}

/** Compress a File image to a small JPEG data URL (keeps DB payload small). */
export function compressImage(file: File, maxSide = 640, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("img"));
      img.onload = () => {
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("ctx"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
