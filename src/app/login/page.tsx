import React from "react";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const allowQuickLogin = process.env.NODE_ENV !== "production";
  return <LoginForm allowQuickLogin={allowQuickLogin} />;
}
