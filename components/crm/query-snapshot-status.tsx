"use client";

import { Button } from "@/components/ui/button";

export function QuerySnapshotStatus({ refresh, refreshing, updatedAt, error }: {
  refresh: () => void;
  refreshing: boolean;
  updatedAt?: number;
  error?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <Button type="button" variant="outline" size="sm" disabled={refreshing} onClick={refresh}>
        {refreshing ? "Actualisation…" : "Actualiser"}
      </Button>
      <span aria-live="polite">
        {error ?? (updatedAt ? `Historique actualisé à ${new Date(updatedAt).toLocaleTimeString("fr-MA", { timeZone: "Africa/Casablanca", hour: "2-digit", minute: "2-digit" })}.` : "Historique actualisé à la demande.")}
      </span>
    </div>
  );
}
