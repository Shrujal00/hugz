import { useSyncExternalStore } from "react";
import type { Route } from "@/lib/platform";

let route: Route = "/login";
const listeners = new Set<() => void>();

export function navigate(to: Route) {
  if (to === route) return;
  route = to;
  for (const l of listeners) l();
}

export function useRoute() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => route,
  );
}
