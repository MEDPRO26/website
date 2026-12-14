"use client";

import Image from "next/image";
import {SupplierQuoteCorrectionDialog} from "@/components/crm/supplier-quote-correction-dialog";
import { useQuery } from "convex/react";
import { CheckCircle2, Copy, Loader2, Merge, Pencil, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/page-header";
import { Tag } from "@/components/dashboard/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {FunctionReturnType} from "convex/server";
import {COMMISSION_BILLING, type CommissionBillingFrequency} from "@/lib/crm/commission-billing";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSupplierCommissionReport } from "@/hooks/use-supplier-commission-report";
import { billingDate, validBillingMonth } from "@/lib/crm/recurring-commissions";
import { useSupplierSession } from "@/hooks/use-supplier-session";
import {
  SupplierCommissionSettleDialog,
  type SettleTargetItem,
} from "@/components/crm/supplier-commission-settle-dialog";
import { formatMad } from "@/lib/crm/pricing";
import {
  S2MBO_BANK_LOGO,
  S2MBO_BANK_NAME,
  S2MBO_COMMISSION_RIB,
  S2MBO_COMMISSION_RIB_COMPACT,
} from "@/lib/s2mbo-bank";
import { cn } from "@/lib/utils";

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BankRibCard({ description }: { description: string }) {
  const copyRib = async () => {
    try {
      await navigator.clipboard.writeText(S2MBO_COMMISSION_RIB_COMPACT);
      toast.success("RIB copié.");
    } catch {
      toast.error("Impossible de copier le RIB.");
    }
  };

  return (
    <Card className="mb-4 border-primary/15 bg-primary/[0.03] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-stretch gap-3 sm:gap-4">
          <div className="flex w-28 shrink-0 items-center justify-center self-stretch overflow-hidden rounded-xl bg-white p-2 shadow-sm ring-1 ring-border/60 sm:w-36">
            <Image
              src={S2MBO_BANK_LOGO}
              alt={S2MBO_BANK_NAME}
              width={180}
              height={100}
              className="h-auto w-full object-contain object-center"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Virement bancaire — S2MBO
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
            <p className="mt-2 font-mono text-sm font-semibold tracking-wide text-foreground sm:text-base">
              RIB {S2MBO_BANK_NAME} : {S2MBO_COMMISSION_RIB}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="shrink-0 rounded-xl"
          onClick={() => void copyRib()}
        >
          <Copy className="size-4" />
          Copier le RIB
        </Button>
      </div>
    </Card>
  );
}

export function SupplierCommissionsPage({ initialMonth }: { initialMonth?: string } = {}) {
  const { canQuerySupplier } = useSupplierSession();
  const [month, setMonth] = useState(() => initialMonth && validBillingMonth(initialMonth) ? initialMonth : billingDate(Date.now()).slice(0, 7));
  const { rows, refresh } = useSupplierCommissionReport(canQuerySupplier, month);
  return <SupplierCommissionReport rows={rows} month={month} onMonthChange={setMonth} onRefresh={refresh} />;
}

type CommissionRows = FunctionReturnType<typeof api.supplierOrderCommissions.list>;

export function SupplierCommissionReport({rows: allRows, month, onMonthChange: setMonth, onRefresh: refresh}: {
  rows: CommissionRows | undefined; month: string; onMonthChange: (month: string) => void; onRefresh: () => void;
}) {
  const [billingFilter, setBillingFilter] = useState<"all" | CommissionBillingFrequency>("all");
  const rows = useMemo(() => (allRows ?? []).filter(row => billingFilter === "all" || row.frequency === billingFilter), [allRows, billingFilter]);
  const [selectedIds, setSelectedIds] = useState<Id<"orderSupplierQuotes">[]>([]);
  const [correctionId, setCorrectionId] = useState<Id<"orderSupplierQuotes"> | null>(null);
  const [settleTargets, setSettleTargets] = useState<SettleTargetItem[]>([]);

  const unpaidRows = useMemo(
    () => (rows ?? []).filter((row) => row.state === "due"),
    [rows]
  );

  const selectedUnpaid = useMemo(
    () => unpaidRows.filter((row) => selectedIds.includes(row.quoteId)),
    [unpaidRows, selectedIds]
  );

  const selectedTotal = selectedUnpaid.reduce(
    (sum, row) => sum + row.commissionAmount,
    0
  );

  const allUnpaidSelected =
    unpaidRows.length > 0 && selectedUnpaid.length === unpaidRows.length;

  const toggleSelected = (quoteId: Id<"orderSupplierQuotes">, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked) {
        return current.includes(quoteId) ? current : [...current, quoteId];
      }
      return current.filter((id) => id !== quoteId);
    });
  };

  const toggleSelectAllUnpaid = (checked: boolean) => {
    if (!checked) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(unpaidRows.map((row) => row.quoteId));
  };

  const openSettle = (items: SettleTargetItem[]) => {
    if (items.length === 0) return;
    setSettleTargets(items);
  };

  if (allRows === undefined) {
    return (
      <p className="text-sm text-muted-foreground">Chargement des honoraires…</p>
    );
  }

  const unpaidTotal = unpaidRows.reduce((sum, row) => sum + row.commissionAmount, 0);
  const upcomingTotal = rows.filter(row => row.state === "upcoming").reduce((sum, row) => sum + row.commissionAmount, 0);
  const paidTotal = rows
    .filter((row) => row.commissionPaid)
    .reduce((sum, row) => sum + row.commissionAmount, 0);

  return (
    <div>
      <PageHeader
        title="Honoraires"
        description="Suivez vos honoraires forfaitaires, horaires ou journaliers et vos échéances mensuelles."
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer les honoraires par facturation">
        <Button type="button" variant={billingFilter === "all" ? "default" : "outline"} aria-pressed={billingFilter === "all"}
          onClick={() => {setBillingFilter("all");setSelectedIds([]);}}>Tous ({allRows.length})</Button>
        {(["flat", "monthly", "hourly", "daily", ...(allRows.some(row => row.frequency === "once") ? ["once"] : [])] as CommissionBillingFrequency[]).map(frequency => (
          <Button key={frequency} type="button" variant={billingFilter === frequency ? "default" : "outline"} aria-pressed={billingFilter === frequency}
            onClick={() => {setBillingFilter(frequency);setSelectedIds([]);}}>
            {COMMISSION_BILLING[frequency].label}{frequency === "monthly" ? " · périodique" : ""} ({allRows.filter(row => row.frequency === frequency).length})
          </Button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs"><Label htmlFor="supplier-commission-month">Mois des commissions mensuelles</Label><Input id="supplier-commission-month" type="month" value={month} disabled={billingFilter !== "all" && billingFilter !== "monthly"} onChange={event => { if (validBillingMonth(event.target.value)) { setMonth(event.target.value); setSelectedIds([]); } }} /></div>
        <Button type="button" variant="outline" onClick={refresh}>Actualiser</Button>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">Le mois choisi concerne uniquement les échéances mensuelles. Les forfaits et les honoraires horaires ou journaliers couvrent leur période complète.</p>
      <Card className="mb-4 space-y-2 p-4 text-sm text-muted-foreground">
        {billingFilter === "all" ? <div className="grid gap-3 sm:grid-cols-2">
          {(["flat", "monthly", "hourly", "daily"] as const).map(frequency => <p key={frequency}><strong className="text-foreground">{COMMISSION_BILLING[frequency].label} :</strong> {COMMISSION_BILLING[frequency].description}</p>)}
        </div> : <p><strong className="text-foreground">{COMMISSION_BILLING[billingFilter].label} :</strong> {COMMISSION_BILLING[billingFilter].description}</p>}
        <p>Cliquez sur « Régler » pour déclarer le paiement de l’honoraire. Choisissez le mode de règlement et ajoutez le reçu bancaire si nécessaire. Confirmer la fin d’une prestation ou une livraison ne déclare pas ce règlement.</p>
      </Card>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-status-error/10 text-status-error">
            <Wallet className="size-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              À régler
            </p>
            <p className="text-2xl font-bold text-foreground">{formatMad(unpaidTotal)}</p>
            <p className="text-xs text-muted-foreground">{unpaidRows.length} honoraire(s) dû(s){billingFilter !== "all" ? ` · ${COMMISSION_BILLING[billingFilter].label}` : " · toutes facturations"}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-success/10 text-success">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Déjà réglés
            </p>
            <p className="text-2xl font-bold text-foreground">{formatMad(paidTotal)}</p>
            <p className="text-xs text-muted-foreground">{rows.filter(row => row.commissionPaid).length} règlement(s) enregistré(s) dans cette vue</p>
          </div>
        </Card>
      </div>

      {upcomingTotal > 0 ? <p className="mb-4 text-sm text-muted-foreground">{formatMad(upcomingTotal)} à venir : ces échéances mensuelles ne sont pas encore dues.</p> : null}

      <BankRibCard description="Merci d'effectuer le virement de l'honoraire de S2MBO sur le compte ci-dessous, puis de téléverser le reçu lors du règlement." />

      {unpaidRows.length > 1 ? (
        <Card
          className={cn(
            "mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
            selectedUnpaid.length > 1 && "border-brand/30 bg-brand-soft/20"
          )}
        >
          <div>
            <p className="text-sm font-semibold text-foreground">
              Paiement groupé
            </p>
            <p className="text-xs text-muted-foreground">
              Cochez plusieurs commandes non réglées pour payer en une fois avec un seul
              reçu (ex. {formatMad(unpaidTotal)}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => toggleSelectAllUnpaid(!allUnpaidSelected)}
            >
              {allUnpaidSelected ? "Tout désélectionner" : "Tout sélectionner"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedUnpaid.length < 2}
              onClick={() =>
                openSettle(
                  selectedUnpaid.map((row) => ({
                    quoteId: row.quoteId,
                    orderRef: row.orderRef,
                    commissionAmount: row.commissionAmount,
                    periodDate: row.periodDate,
                    frequency: row.frequency,
                  }))
                )
              }
            >
              <Merge className="size-4" />
              {selectedUnpaid.length > 1
                ? `Régler ensemble · ${formatMad(selectedTotal)}`
                : "Régler ensemble"}
            </Button>
          </div>
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {billingFilter === "all" ? "Aucun honoraire pour le moment. Les honoraires apparaissent après confirmation de la prestation ou de la livraison." : `Aucun honoraire ${COMMISSION_BILLING[billingFilter].label.toLowerCase()} dans cette vue.`}
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="text-left text-xs text-muted-foreground">
                  {unpaidRows.length > 1 ? (
                    <th className="w-10 px-3 py-2.5">
                      <Checkbox
                        checked={allUnpaidSelected}
                        onCheckedChange={(checked) =>
                          toggleSelectAllUnpaid(checked === true)
                        }
                        aria-label="Sélectionner tous les honoraires non réglés"
                      />
                    </th>
                  ) : null}
                  <th className="px-4 py-2.5 font-medium">Commande</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Facturation</th>
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Prix client (devis)
                  </th>
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Honoraires
                  </th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Statut</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Mode de règlement</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Date</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const selected = selectedIds.includes(row.quoteId);
                  return (
                    <tr
                      key={row.quoteId}
                      className={cn(
                        "border-t border-border",
                        selected && row.state === "due" && "bg-brand-soft/30"
                      )}
                    >
                      {unpaidRows.length > 1 ? (
                        <td className="px-3 py-3">
                          {row.state !== "due" ? (
                            <span className="block size-4" />
                          ) : (
                            <Checkbox
                              checked={selected}
                              onCheckedChange={(checked) =>
                                toggleSelected(row.quoteId, checked === true)
                              }
                              aria-label={`Sélectionner ${row.orderRef}`}
                            />
                          )}
                        </td>
                      ) : null}
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-brand">
                        {row.orderRef}
                        <span className="mt-1 block font-sans text-xs font-normal text-muted-foreground">{row.orderType}</span>
                        {row.periodDate ? <span className="mt-1 block font-sans text-xs font-normal text-muted-foreground">Échéance : {row.periodDate.split("-").reverse().join("/")}</span> : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Tag>{COMMISSION_BILLING[row.frequency].label}</Tag>
                        <span className="mt-1 block text-xs text-muted-foreground">{COMMISSION_BILLING[row.frequency].rule}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {formatMad(row.finalPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-brand-deep whitespace-nowrap">
                        {formatMad(row.commissionAmount)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.commissionPaid ? (
                          <Tag tone="success">Payé</Tag>
                        ) : row.state === "upcoming" ? (
                          <Tag tone="neutral">À venir</Tag>
                        ) : (
                          <Tag tone="warning">Non réglé</Tag>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {row.commissionPaid ? row.commissionPaymentLabel : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {row.commissionPaidAt ? `Payé le ${formatDate(row.commissionPaidAt)}` : formatDate(row.deliveredAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                        {!row.commissionPaid ? <Button type="button" size="sm" variant="outline" aria-label={`Corriger les montants de ${row.orderRef}`} onClick={() => setCorrectionId(row.quoteId)}><Pencil className="size-4" />Corriger les montants</Button> : null}
                        {row.commissionPaid ? (
                          <CommissionReceiptButton
                            quoteId={row.quoteId}
                            hasReceipt={row.hasReceipt}
                            periodDate={row.periodDate}
                          />
                        ) : row.state === "upcoming" ? <span className="text-xs text-muted-foreground">À l’échéance</span> : (
                          <Button
                            size="sm"
                            className="rounded-lg"
                            onClick={() =>
                              openSettle([
                                {
                                  quoteId: row.quoteId,
                                  orderRef: row.orderRef,
                                  commissionAmount: row.commissionAmount,
                                  periodDate: row.periodDate,
                                  frequency: row.frequency,
                                },
                              ])
                            }
                          >
                            Régler
                          </Button>
                        )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SupplierQuoteCorrectionDialog quoteId={correctionId} onClose={() => setCorrectionId(null)} onSaved={() => {setCorrectionId(null);setSelectedIds([]);refresh();}} />

      <SupplierCommissionSettleDialog
        open={settleTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setSettleTargets([]);
        }}
        targets={settleTargets}
        onSettled={() => {
          setSettleTargets([]);
          setSelectedIds([]);
          refresh();
        }}
      />
    </div>
  );
}

function CommissionReceiptButton({
  quoteId,
  hasReceipt,
  periodDate,
}: {
  quoteId: Id<"orderSupplierQuotes">;
  hasReceipt: boolean;
  periodDate: string | null;
}) {
  const receiptUrl = useQuery(api.supplierOrderCommissions.getReceipt, hasReceipt ? { quoteId, periodDate } : "skip");

  if (!hasReceipt) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  if (receiptUrl === undefined) {
    return <Loader2 className="ml-auto size-4 animate-spin text-muted-foreground" />;
  }

  if (!receiptUrl) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <Button size="sm" variant="outline" asChild>
      <a href={receiptUrl} target="_blank" rel="noreferrer">
        Voir reçu
      </a>
    </Button>
  );
}
