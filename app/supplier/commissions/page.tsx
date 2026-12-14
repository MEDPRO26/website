import { SupplierCommissionsPage } from "@/components/crm/pages/supplier-commissions";
import { validBillingMonth } from "@/lib/crm/recurring-commissions";

export default async function SupplierCommissionsRoute({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const { month } = await searchParams;
  const initialMonth = typeof month === "string" && validBillingMonth(month) ? month : undefined;
  return <SupplierCommissionsPage key={initialMonth ?? "current"} initialMonth={initialMonth} />;
}
