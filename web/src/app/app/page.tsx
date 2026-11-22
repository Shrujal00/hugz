import type { Metadata } from "next";
import { HugzApp } from "@/components/HugzApp";

export const metadata: Metadata = { title: "Hugz" };

export default function AppPage() {
  return <HugzApp />;
}
