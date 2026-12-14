import type { FunctionReturnType } from "convex/server";
import { CalendarClock, ClipboardList, Wallet } from "lucide-react";
import type { api } from "@/convex/_generated/api";
import { StatCard } from "@/components/dashboard/stat-card";
import { formatMad } from "@/lib/crm/pricing";

export type CommissionOverview = FunctionReturnType<typeof api.orderCommissionOverview.get>;
export function CommissionOverviewCards({ data }: { data?: CommissionOverview }) {
  const monthLabel = data ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(data.month+"-01T12:00:00Z")) : "mois sélectionné";
  const resetLabel = data ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(data.resetAt) : "le nouveau départ";
  const throughLabel = data ? data.asOfDate.split("-").reverse().join("/") : "aujourd’hui";
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard label="Commissions enregistrées — ventes" value={data ? formatMad(data.saleCommission) : "—"} icon={Wallet} tone="brand"
        hint={data ? `${formatMad(data.saleCommission - data.saleUnpaidCommission)} réglés · ${formatMad(data.saleUnpaidCommission)} non réglés. Ventes enregistrées depuis le ${resetLabel}, une commission par commande.` : "Ventes uniquement depuis le nouveau départ."} />
      <StatCard label="Commissions mensuelles cumulées" value={data ? formatMad(data.monthlyLifetimeCommission) : "—"} icon={CalendarClock} tone="info"
        hint={data ? `${data.monthlyLifetimePeriodCount} échéance(s) cumulée(s) au ${throughLabel}, réglées ou non. Nouvelles commandes : depuis leur début confirmé. Anciennes commandes : échéances après le nouveau départ (${resetLabel}).` : "Échéances mensuelles atteintes depuis le nouveau départ."} />
      <StatCard label="Mensuelles à encaisser ce mois" value={data ? formatMad(data.monthly.unpaidAmount) : "—"} icon={ClipboardList} tone="warning"
        hint={data ? `${monthLabel} · ${formatMad(data.monthly.paidAmount)} réglés. ${formatMad(data.monthly.dueNowAmount)} échus à encaisser. ${formatMad(data.monthly.upcomingAmount)} à venir, hors montant à encaisser.` : "Mensualités non réglées pour le mois choisi dans le sélecteur."} />
      <StatCard label="Honoraires journaliers / horaires / forfaits" value={data ? formatMad(data.dailyCommission) : "—"} icon={Wallet} tone="brand"
        hint={data ? `${formatMad(data.dailyUnpaidCommission)} à régler. Tarif par jour ou par heure × durée confirmée, ou forfait unique pour la prestation.` : "Honoraires sur la durée confirmée ou forfait unique, sans renouvellement."} />
    </div>
  );
}
