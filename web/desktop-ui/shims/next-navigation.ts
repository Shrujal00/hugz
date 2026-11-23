import type { Route } from "@/lib/platform";
import { navigate } from "../router";

export function useRouter() {
  return {
    push: (to: string) => navigate(to as Route),
    replace: (to: string) => navigate(to as Route),
    refresh: () => {},
    back: () => {},
    forward: () => {},
    prefetch: () => {},
  };
}
