import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place } from "../lib/types";
import { BATNA_CENTER } from "../lib/geo";

interface Props {
  pickup: Place | null;
  stops: Place[];
  line: [number, number][] | null;
  onTap?: (lat: number, lng: number) => void;
  height?: number;
}

const pin = (text: string, cls: "a" | "b") =>
  L.divIcon({
    className: "",
    html: `<div class="golink-pin ${cls}"><span>${text}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });

export default function MapView({ pickup, stops, line, onTap, height = 280 }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const tapRef = useRef<Props["onTap"]>(onTap);

  useEffect(() => {
    tapRef.current = onTap;
  }, [onTap]);

  // init once
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let map: L.Map;
    try {
      map = L.map(el, { zoomControl: false }).setView([BATNA_CENTER.lat, BATNA_CENTER.lng], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);
      L.control.zoom({ position: "bottomleft" }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      map.on("click", (e: L.LeafletMouseEvent) => tapRef.current?.(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
    } catch {
      return;
    }
    const t = setTimeout(() => map.invalidateSize(), 250);
    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // draw
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const pts: L.LatLngExpression[] = [];
    if (pickup) {
      L.marker([pickup.lat, pickup.lng], { icon: pin("أ", "a") }).addTo(layer);
      pts.push([pickup.lat, pickup.lng]);
    }
    stops.forEach((s, i) => {
      L.marker([s.lat, s.lng], { icon: pin(String(i + 1), "b") }).addTo(layer);
      pts.push([s.lat, s.lng]);
    });
    if (line && line.length > 1) {
      L.polyline(line, { color: "#0f766e", weight: 5, opacity: 0.85 }).addTo(layer);
    }
    if (line && line.length > 1) {
      map.fitBounds(L.latLngBounds(line), { padding: [30, 30], maxZoom: 16 });
    } else if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
    } else if (pts.length === 1) {
      map.setView(pts[0], 15);
    }
  }, [pickup, stops, line]);

  return <div ref={elRef} style={{ height }} className="w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-200" />;
}
