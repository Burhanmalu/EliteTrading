import { redirect } from "next/navigation";
import { getSession, canAccessFinance } from "@/lib/auth";
import { ErpShell } from "@/components/ErpShell";
import { FinanceClient } from "@/components/FinanceClient";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canAccessFinance(session)) redirect("/quotations");

  return (
    <ErpShell user={session}>
      <FinanceClient />
    </ErpShell>
  );
}
