import { redirect } from "next/navigation";
import { requireSession } from "@/lib/require-auth";
import { ErpShell } from "@/components/ErpShell";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const user = await requireSession();
  if (user.roleName !== "ADMIN") {
    redirect("/quotations");
  }
  return (
    <ErpShell user={user}>
      <SettingsClient isAdmin={true} />
    </ErpShell>
  );
}

