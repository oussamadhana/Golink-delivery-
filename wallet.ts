import { useCallback, useState } from "react";
import { lsGet, lsSet } from "./storage";
import { uid } from "./format";

export interface Tx {
  id: string;
  t: number;
  amount: number;
  label: string;
}

interface WalletData {
  balance: number;
  txs: Tx[];
}

const key = (driverId: string) => `golink.wallet.${driverId}`;

function load(driverId: string): WalletData {
  const w = lsGet<WalletData | null>(key(driverId), null);
  if (w && typeof w.balance === "number" && Array.isArray(w.txs)) return w;
  return { balance: 1000, txs: [{ id: uid("TX"), t: Date.now(), amount: 1000, label: "رصيد ترحيبي" }] };
}

export function useWallet(driverId: string) {
  const [wallet, setWallet] = useState<WalletData>(() => load(driverId));

  const add = useCallback(
    (amount: number, label: string) => {
      setWallet((prev) => {
        const next: WalletData = {
          balance: prev.balance + amount,
          txs: [{ id: uid("TX"), t: Date.now(), amount, label }, ...prev.txs].slice(0, 50),
        };
        lsSet(key(driverId), next);
        return next;
      });
    },
    [driverId]
  );

  return { balance: wallet.balance, txs: wallet.txs, add };
}
