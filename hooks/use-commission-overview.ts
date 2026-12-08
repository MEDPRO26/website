"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { useQuerySnapshot } from "@/hooks/use-query-snapshot";
import type { CommissionReportingScope } from "@/lib/crm/commission-reporting";
import { billingDate } from "@/lib/crm/recurring-commissions";

export function useCommissionOverview(enabled: boolean, scope: CommissionReportingScope = "current") {
  const [asOf, setAsOf] = useState(() => Date.now());
  const [month, setMonth] = useState(() => billingDate(Date.now()).slice(0, 7));
  const revision = useQuery(api.orderCommissionOverview.revision, enabled ? {} : "skip");
  const snapshot = useQuerySnapshot(api.orderCommissionOverview.get, enabled && revision ? { asOf: Math.max(asOf, revision.changedAt), month, scope, revision: revision.key } : "skip");
  return { ...snapshot, month, setMonth, refresh: () => setAsOf(previous => Math.max(Date.now(), previous + 1)) };
}
