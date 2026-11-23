import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";

export const metadata: Metadata = { title: "Create your account · Hugz" };

export default function SignupPage() {
  return <AuthCard mode="signup" />;
}
