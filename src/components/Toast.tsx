import { useCallback, useEffect, useRef, useState } from "react";

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const node = msg ? (
    <div className="fixed bottom-6 inset-x-0 z-[2000] flex justify-center px-4 pointer-events-none">
      <div className="pop max-w-sm rounded-2xl bg-slate-900 text-white text-sm font-semibold px-4 py-3 shadow-xl">{msg}</div>
    </div>
  ) : null;

  return { show, node };
}
