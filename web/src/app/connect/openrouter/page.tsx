import type { Metadata } from "next";
import { OpenRouterCallback } from "@/components/OpenRouterCallback";

export const metadata: Metadata = { title: "Connecting OpenRouter · Hugz" };

export default function OpenRouterCallbackPage() {
  return <OpenRouterCallback />;
}
