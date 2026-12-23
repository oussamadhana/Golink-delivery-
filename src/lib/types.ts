export type Role = "customer" | "driver" | "admin";
export type ServiceId = "ride" | "agency" | "wholesale" | "heavy" | "rdv";
export type OrderStatus = "pending" | "accepted" | "picked" | "delivered" | "cancelled";

export interface Place {
  lat: number;
  lng: number;
  label: string;
}

export interface DriverInfo {
  id: string;
  name: string;
  phone: string;
}

export interface Session {
  role: Role;
  driver?: DriverInfo;
}

export interface Order {
  id: string;
  createdAt: number;
  clientId: string;
  customerName: string;
  phone: string;
  service: ServiceId;
  pickup: Place;
  stops: Place[];
  km: number;
  routeSource: "osrm" | "estimate";
  suggested: number;
  price: number;
  nego: number; // -20 | 0 | 30
  payment: "COD";
  notes: string;
  scheduledAt: number | null;
  status: OrderStatus;
  otp: string;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  acceptedAt?: number;
  pickedAt?: number;
  deliveredAt?: number;
  proof?: string;
  commission?: number;
}
