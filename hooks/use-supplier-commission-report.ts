"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { billingDate } from "@/lib/crm/recurring-commissions";

export function useSupplierCommissionReport(enabled: boolean, month?: string) {
  const [today, setToday] = useState(() => billingDate(Date.now()));
  const selectedMonth = month ?? today.slice(0, 7);
  const rows = useQuery(api.supplierOrderCommissions.list, enabled ? {today, month: selectedMonth} : "skip");
  return {rows, today, month: selectedMonth, refresh: () => setToday(billingDate(Date.now()))};
}
