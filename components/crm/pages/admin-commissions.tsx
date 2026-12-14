"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ClipboardList, Loader2, Wallet } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/dashboard/page-header";
import type { CommissionOverview } from "@/components/crm/commission-overview-cards";
import { CommissionOverviewCards } from "@/components/crm/commission-overview-cards";
import { QuerySnapshotStatus } from "@/components/crm/query-snapshot-status";
import { useCommissionOverview } from "@/hooks/use-commission-overview";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MonthlyOrderCommissions } from "@/components/crm/monthly-order-commissions";
import { validBillingMonth } from "@/lib/crm/recurring-commissions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tag } from "@/components/dashboard/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdminSession } from "@/hooks/use-admin-session";
import { formatMad } from "@/lib/crm/pricing";

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AdminCommissionsPage() {
  const { canQuery, can } = useAdminSession();
  const [activeTab, setActiveTab] = useState("history");
  const [view, setView] = useState("current");
  const currentSnapshot = useCommissionOverview(canQuery("commissions.view"));
  const legacySnapshot = useCommissionOverview(canQuery("commissions.view") && view === "legacy", "legacy");
  const snapshot = view === "legacy" ? legacySnapshot : currentSnapshot;
  const stats = snapshot.data;
  const resetLabel = stats ? new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(stats.resetAt) : "";
  const rows = stats?.rows.filter(row => row.frequency === "once" && row.orderType.toLowerCase().includes("vente"));
  const dailyRows = stats?.rows.filter(row => (row.frequency === "daily" || row.frequency === "hourly" || row.frequency === "flat")) ?? [];

  if (rows === undefined || stats === undefined) {
    return (
      <div><PageHeader title="Commissions" description="Commissions de vente et suivi des échéances mensuelles de location ou d’aide à domicile." /><QuerySnapshotStatus {...snapshot} />{!snapshot.error ? <p className="text-sm text-muted-foreground">Chargement des commissions…</p> : null}</div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Commissions"
        description="Ventes ponctuelles, cumul des commissions mensuelles et mensualités à encaisser pour le mois choisi."
      />

      <QuerySnapshotStatus {...snapshot} />
      <Tabs value={view} onValueChange={setView}>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs">
            <Label htmlFor="commission-month">Mois des mensualités à encaisser</Label>
            <Input id="commission-month" type="month" value={currentSnapshot.month} disabled={view === "legacy"} onChange={e => { if (validBillingMonth(e.target.value)) currentSnapshot.setMonth(e.target.value); }} />
          </div>
          <TabsList aria-label="Vue des commissions">
            <TabsTrigger value="current">Vue actuelle</TabsTrigger>
            <TabsTrigger value="legacy">Ancien vente</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="current">
          <CommissionOverviewCards data={stats} />
          <Card className="my-4 p-4 text-sm">
            <p className="font-medium">Comprendre les montants</p>
            <p className="mt-1 text-muted-foreground">
              La vue actuelle repart du {resetLabel}. Les anciennes commissions restent dans « Ancien vente ». Les nouvelles ventes sont comptées une seule fois. Les nouvelles locations gardent leurs échéances depuis leur début confirmé, même si ce début est antérieur au nouveau départ. Les locations et l’aide à domicile existantes reprennent à leur prochaine échéance, sans changer leur date anniversaire. Le cumul et le montant à encaisser comptent les échéances déjà atteintes depuis ce nouveau départ ; les échéances futures restent indiquées à venir. Le mois choisi filtre le tableau et le montant à encaisser.
            </p>
          </Card>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-3 h-auto flex-wrap justify-start gap-1">
              <TabsTrigger value="history">Commissions de vente ({rows.length})</TabsTrigger>
              <TabsTrigger value="monthly">Forfaits mensuels ({stats.monthlyRows.length})</TabsTrigger>
              <TabsTrigger value="daily">Journaliers / horaires / forfaits ({dailyRows.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="monthly">
              <MonthlyOrderCommissions data={stats} canManage={can("commissions.manage")} onChanged={snapshot.refresh} />
            </TabsContent>
            <TabsContent value="daily">
              <p className="mb-3 text-sm text-muted-foreground">Honoraires journaliers ou horaires calculés sur la durée confirmée, et forfaits uniques des prestations : {formatMad(stats.dailyCommission)} au total, dont {formatMad(stats.dailyUnpaidCommission)} à régler. Ces montants se règlent pour la période complète et ne créent pas de renouvellement mensuel.</p>
              <CommissionHistoryTable rows={dailyRows} showBillingBasis canDeclarePayment={can("commissions.manage")} onChanged={snapshot.refresh} />
            </TabsContent>
            <TabsContent value="history">
              <p className="mb-3 text-sm text-muted-foreground">Commissions ponctuelles des ventes enregistrées depuis le nouveau départ. {formatMad(stats.saleCommission - stats.saleUnpaidCommission)} réglés et {formatMad(stats.saleUnpaidCommission)} non réglés. Les locations et prestations figurent dans les forfaits mensuels ou les honoraires journaliers, horaires ou forfaitaires selon leur facturation.</p>
              <CommissionHistoryTable rows={rows} canDeclarePayment={can("commissions.manage")} onChanged={snapshot.refresh} />
            </TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="legacy">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Commissions enregistrées — ancien total" value={formatMad(stats.totalCommission)} icon={Wallet} tone="brand" hint={`${stats.quoteCount} commissions initiales antérieures au nouveau départ.`} />
            <StatCard label="Commissions réglées" value={formatMad(stats.paidCommission)} icon={Wallet} tone="success" hint="Montants marqués réglés dans l’historique initial." />
            <StatCard label="Commissions non réglées" value={formatMad(stats.unpaidCommission)} icon={ClipboardList} tone="warning" hint="Montants encore marqués non réglés dans l’historique initial." />
          </div>
          <Card className="my-4 p-4 text-sm">
            <p className="font-medium">Ancien tableau des commissions</p>
            <p className="mt-1 text-muted-foreground">Cet historique conserve les commissions initiales des devis antérieurs au {resetLabel}, y compris les anciennes locations et l’aide à domicile. Il ne se limite pas aux ventes. Les renouvellements mensuels ne sont pas ajoutés à ce total. Le sélecteur de mois ne filtre pas cet historique.</p>
          </Card>
          <CommissionHistoryTable rows={stats.rows} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CommissionHistoryTable({ rows, showBillingBasis = false, canDeclarePayment = false, onChanged }: {
  rows: CommissionOverview["rows"]; showBillingBasis?: boolean; canDeclarePayment?: boolean; onChanged?: () => void;
}) {
  const markPaid = useMutation(api.commissions.markPaid);
  const [paymentTarget, setPaymentTarget] = useState<CommissionOverview["rows"][number] | null>(null);
  const [saving, setSaving] = useState(false);

  async function confirmPayment() {
    if (!paymentTarget) return;
    setSaving(true);
    try {
      await markPaid({quoteId: paymentTarget.quoteId});
      setPaymentTarget(null);
      onChanged?.();
      toast.success("La commission est déclarée réglée.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer le règlement.");
    } finally {
      setSaving(false);
    }
  }

  return <>{rows.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Aucune commission enregistrée.
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Commande</th>
                  <th className="px-4 py-2.5 font-medium">Fournisseur</th>
                  {showBillingBasis ? <th className="px-4 py-2.5 font-medium whitespace-nowrap">Facturation</th> : null}
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Prix client
                  </th>
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Commission
                  </th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Règlement</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Mode</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Date</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                    <tr key={row.quoteId} className="border-t border-border">
                      <td className="px-4 py-3 font-mono text-xs text-brand">
                        {row.orderRef}
                        <span className="mt-1 block text-[10px] font-sans text-muted-foreground">{row.orderType}</span>
                      </td>
                      <td className="px-4 py-3">{row.supplierName}</td>
                      {showBillingBasis ? <td className="px-4 py-3 whitespace-nowrap"><Tag>{row.frequency === "flat" ? "Forfait" : row.frequency === "hourly" ? "Horaire" : "Journalier"}</Tag></td> : null}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {formatMad(row.finalPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-brand-deep whitespace-nowrap">
                        {formatMad(row.commissionAmount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.commissionPaid ? (
                          <Tag tone="success">Réglé</Tag>
                        ) : (
                          <Tag tone="warning">Non réglé</Tag>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {row.commissionPaid ? row.commissionPaymentLabel : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(row.submittedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {row.hasReceipt ? (
                            <AdminCommissionReceiptButton quoteId={row.quoteId} />
                          ) : null}
                          {canDeclarePayment && row.frequency !== "monthly" && !row.commissionPaid ? (
                            <Button size="sm" aria-label={`Déclarer payé pour ${row.orderRef}`} onClick={() => setPaymentTarget(row)}>Déclarer payé</Button>
                          ) : null}
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/admin/orders/${row.orderId}`}>Voir</Link>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    <Dialog open={paymentTarget !== null} onOpenChange={open => {if (!open && !saving) setPaymentTarget(null);}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{paymentTarget?.frequency === "daily" || paymentTarget?.frequency === "hourly" || paymentTarget?.frequency === "flat" ? "Déclarer l’honoraire réglé" : "Déclarer la commission de vente réglée"}</DialogTitle>
          <DialogDescription>
            {paymentTarget?.orderRef} — {paymentTarget ? formatMad(paymentTarget.commissionAmount) : ""} pour toute la période confirmée.
            Cette action enregistre le règlement reçu ; elle n’effectue aucun transfert d’argent.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={saving} onClick={() => setPaymentTarget(null)}>Annuler</Button>
          <Button disabled={saving} onClick={() => void confirmPayment()}>{saving ? "Enregistrement…" : "Confirmer le règlement"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

function AdminCommissionReceiptButton({
  quoteId,
}: {
  quoteId: Id<"orderSupplierQuotes">;
}) {
  const receiptUrl = useQuery(api.supplierPortal.getCommissionReceiptUrl, { quoteId });

  if (receiptUrl === undefined) {
    return (
      <Button size="sm" variant="outline" disabled>
        <Loader2 className="size-4 animate-spin" />
      </Button>
    );
  }

  if (!receiptUrl) {
    return null;
  }

  return (
    <Button size="sm" variant="outline" asChild>
      <a href={receiptUrl} target="_blank" rel="noreferrer">
        Reçu
      </a>
    </Button>
  );
}
