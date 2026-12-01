"use client";

import Image from "next/image";
import { useQuery } from "convex/react";
import { CheckCircle2, Copy, Loader2, Merge, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/page-header";
import { Tag } from "@/components/dashboard/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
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
import { resolveSupplierPartnerKind } from "@/lib/supplier-activity-types";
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

function MonthlyFeeSection() {
  const monthly = useQuery(api.supplierPortal.monthlyFeeStatus, {});

  if (monthly === undefined) {
    return (
      <p className="text-sm text-muted-foreground">Chargement de l&apos;abonnement…</p>
    );
  }

  if (monthly === null) {
    return null;
  }

  return (
    <div>
      <PageHeader
        title="Honoraires"
        description="Location matériel — abonnement mensuel S2MBO (pas d'honoraire par commande)."
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-4 p-4">
          <div
            className={cn(
              "grid size-11 place-items-center rounded-xl",
              monthly.isPaid
                ? "bg-success/10 text-success"
                : "bg-status-error/10 text-status-error"
            )}
          >
            {monthly.isPaid ? (
              <CheckCircle2 className="size-5" />
            ) : (
              <Wallet className="size-5" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Abonnement mensuel
            </p>
            <p className="text-2xl font-bold text-foreground">
              {monthly.isConfigured ? formatMad(monthly.amount) : "—"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {monthly.isConfigured
                ? monthly.isPaid && monthly.paidUntil
                  ? `Payé jusqu'au ${formatDate(monthly.paidUntil)}`
                  : "À régler auprès de S2MBO"
                : "Montant non encore configuré par S2MBO"}
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Statut
            </p>
            <p className="mt-1">
              {!monthly.isConfigured ? (
                <Tag tone="neutral">En attente de configuration</Tag>
              ) : monthly.isPaid ? (
                <Tag tone="success">À jour</Tag>
              ) : (
                <Tag tone="warning">Échu</Tag>
              )}
            </p>
          </div>
        </Card>
      </div>

      <BankRibCard description="Effectuez le virement de votre abonnement mensuel S2MBO sur le compte ci-dessous. Un assistant validera le paiement dans le CRM." />

      <Card className="mb-4 p-4 text-sm text-muted-foreground">
        Les locations de matériel n&apos;ont plus d&apos;honoraire par commande.
        Vous reversez un forfait mensuel fixe à S2MBO, quel que soit le nombre de
        locations.
      </Card>

      {monthly.recentPayments.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Aucun paiement mensuel enregistré pour le moment.
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Période</th>
                  <th className="px-4 py-2.5 font-medium text-right">Montant</th>
                  <th className="px-4 py-2.5 font-medium">Mode</th>
                  <th className="px-4 py-2.5 font-medium">Payé le</th>
                </tr>
              </thead>
              <tbody>
                {monthly.recentPayments.map((payment) => (
                  <tr key={payment.id} className="border-t border-border">
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDate(payment.periodStart)} →{" "}
                      {formatDate(payment.periodEnd)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-brand-deep whitespace-nowrap">
                      {formatMad(payment.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {payment.paymentLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(payment.paidAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function SupplierCommissionsPage() {
  const { supplier, canQuerySupplier } = useSupplierSession();
  const isSoinsPortal =
    resolveSupplierPartnerKind(supplier ?? { type: "" }) === "soins";
  const isMaterielPortal = !isSoinsPortal;

  const rows = useQuery(
    api.supplierPortal.listCommissions,
    canQuerySupplier && isSoinsPortal ? {} : "skip"
  );
  const [selectedIds, setSelectedIds] = useState<Id<"orderSupplierQuotes">[]>([]);
  const [settleTargets, setSettleTargets] = useState<SettleTargetItem[]>([]);

  const unpaidRows = useMemo(
    () => (rows ?? []).filter((row) => !row.commissionPaid),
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

  if (isMaterielPortal) {
    return <MonthlyFeeSection />;
  }

  if (rows === undefined) {
    return (
      <p className="text-sm text-muted-foreground">Chargement des honoraires…</p>
    );
  }

  const unpaidTotal = unpaidRows.reduce((sum, row) => sum + row.commissionAmount, 0);
  const paidTotal = rows
    .filter((row) => row.commissionPaid)
    .reduce((sum, row) => sum + row.commissionAmount, 0);

  return (
    <div>
      <PageHeader
        title="Honoraires"
        description="Commandes livrées — réglez l'honoraire de S2MBO après paiement au client."
      />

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
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="grid size-11 place-items-center rounded-xl bg-success/10 text-success">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Déjà réglées
            </p>
            <p className="text-2xl font-bold text-foreground">{formatMad(paidTotal)}</p>
          </div>
        </Card>
      </div>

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
          Aucun honoraire pour le moment. Les honoraires de S2MBO apparaissent ici une
          fois la prestation confirmée.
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
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Prix client
                  </th>
                  <th className="px-4 py-2.5 font-medium text-right whitespace-nowrap">
                    Honoraires
                  </th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Statut</th>
                  <th className="px-4 py-2.5 font-medium whitespace-nowrap">Mode</th>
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
                        selected && !row.commissionPaid && "bg-brand-soft/30"
                      )}
                    >
                      {unpaidRows.length > 1 ? (
                        <td className="px-3 py-3">
                          {row.commissionPaid ? (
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
                      </td>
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
                        {formatDate(row.deliveredAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.commissionPaid ? (
                          <CommissionReceiptButton
                            quoteId={row.quoteId}
                            hasReceipt={row.hasReceipt}
                          />
                        ) : (
                          <Button
                            size="sm"
                            className="rounded-lg"
                            onClick={() =>
                              openSettle([
                                {
                                  quoteId: row.quoteId,
                                  orderRef: row.orderRef,
                                  commissionAmount: row.commissionAmount,
                                },
                              ])
                            }
                          >
                            Régler
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SupplierCommissionSettleDialog
        open={settleTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setSettleTargets([]);
        }}
        targets={settleTargets}
        onSettled={() => {
          setSettleTargets([]);
          setSelectedIds([]);
        }}
      />
    </div>
  );
}

function CommissionReceiptButton({
  quoteId,
  hasReceipt,
}: {
  quoteId: Id<"orderSupplierQuotes">;
  hasReceipt: boolean;
}) {
  const receiptUrl = useQuery(api.supplierPortal.getCommissionReceiptUrl, { quoteId });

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
