"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdminSession } from "@/hooks/use-admin-session";
import { Tag } from "@/components/dashboard/status-badge";
import { Separator } from "@/components/ui/separator";
import { formatDhPerMonth, formatMad } from "@/lib/crm/pricing";
import { isLocationOrderType } from "@/lib/crm/order-scheduling";

type OrderQuotePanelProps = {
  orderId: Id<"orders">;
  supplierId?: Id<"suppliers">;
  orderType?: string;
};

export function OrderQuotePanel({
  orderId,
  supplierId,
  orderType,
}: OrderQuotePanelProps) {
  const isLocation = isLocationOrderType(orderType);
  const { canQueryAdmin } = useAdminSession();
  const quoteData = useQuery(
    api.quotes.getForOrder,
    canQueryAdmin ? { orderId } : "skip"
  );

  const unavailableSuppliers = quoteData?.unavailableSuppliers ?? [];

  if (!supplierId) {
    if (unavailableSuppliers.length > 0 || quoteData?.declinedSupplier) {
      const names =
        unavailableSuppliers.length > 0
          ? unavailableSuppliers.map((s) => s.name)
          : quoteData?.declinedSupplier
            ? [quoteData.declinedSupplier.name]
            : [];
      return (
        <div className="rounded-lg border border-dashed border-warning/40 bg-warning-soft/30 p-4 text-sm">
          <p className="font-medium text-foreground">Fournisseur non disponible</p>
          <p className="mt-1 text-muted-foreground">
            Déjà déclaré non disponible :{" "}
            <strong>{names.join(", ")}</strong>
            {quoteData?.declinedQuote?.notes
              ? ` (${quoteData.declinedQuote.notes.toLowerCase()})`
              : ""}
            . Affectez un autre fournisseur dans la section{" "}
            <strong>Affectation fournisseur</strong> ci-dessus.
          </p>
        </div>
      );
    }

    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Affectez un fournisseur — il saisira son prix depuis son espace fournisseur.
      </p>
    );
  }

  if (quoteData === undefined) {
    return (
      <p className="text-sm text-muted-foreground">Chargement des devis…</p>
    );
  }

  if (quoteData === null) {
    return null;
  }

  const quote = quoteData.activeQuote;
  const pricing = quoteData.pricing;
  const waitingForSupplier = !quote || quote.status !== "submitted";
  const usesDeclaredCommission = pricing?.usesDeclaredCommission ?? false;
  const monthlyFee = quoteData.supplier?.monthlyFeeMad ?? 0;

  if (waitingForSupplier) {
    return (
      <div className="rounded-lg border border-dashed border-warning/40 bg-warning-soft/30 p-4 text-sm">
        <p className="font-medium text-foreground">En attente du prix fournisseur</p>
        <p className="mt-1 text-muted-foreground">
          {quoteData.supplier?.name ?? "Le fournisseur"} doit confirmer son prix
          {isLocation ? "" : " et la commission"} depuis l&apos;espace{" "}
          <strong>/supplier</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm">
        <Row label="Prix matériel/service" value={formatMad(quote!.basePrice)} />
        <Row label="Livraison" value={formatMad(quote!.deliveryFee)} />
        <Row label="Installation" value={formatMad(quote!.installFee)} />
        <Row label="Autres frais" value={formatMad(quote!.otherFee)} />
        <Separator />
        {isLocation ? (
          <>
            {monthlyFee ? (
              <Row
                label="Abonnement S2MBO"
                value={`${formatDhPerMonth(monthlyFee)}`}
                highlight
              />
            ) : null}
            <p className="text-xs text-muted-foreground">
              Location matériel — pas de commission par commande. Le fournisseur
              reverse un abonnement mensuel S2MBO.
            </p>
          </>
        ) : (
          <Row
            label={
              usesDeclaredCommission
                ? "Commission S2MBO (déclarée)"
                : `Commission S2MBO (${pricing!.commissionPct} %)`
            }
            value={formatMad(pricing!.commissionAmount)}
            highlight
          />
        )}
        {quote!.notes ? (
          <p className="pt-2 text-xs italic text-muted-foreground">
            Note fournisseur : {quote!.notes}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Confirmé par {quoteData.supplier?.name}
        </p>
        {isLocation ? (
          <Tag tone="info">Abonnement mensuel</Tag>
        ) : quote!.commissionPaidAt ? (
          <Tag tone="success">Commission réglée</Tag>
        ) : (
          <Tag tone="warning">Commission en attente</Tag>
        )}
      </div>
      <div className="flex min-w-[200px] flex-col justify-between rounded-2xl bg-secondary p-5 text-white shadow-lg shadow-secondary/25">
        <div className="space-y-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/70">
              Total client
            </p>
            <p className="mt-2 font-mono text-3xl font-bold leading-none">
              {formatMad(pricing!.finalPrice).replace(" MAD", "")}
            </p>
            <p className="mt-1 text-sm text-white/80">Dirhams</p>
          </div>
          {!isLocation ? (
            <div className="border-t border-white/15 pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/70">
                Commission S2MBO
              </p>
              <p className="mt-2 font-mono text-2xl font-bold leading-none text-white">
                {formatMad(pricing!.commissionAmount).replace(" MAD", "")}
              </p>
              <p className="mt-1 text-sm text-white/80">Dirhams</p>
            </div>
          ) : (
            <div className="border-t border-white/15 pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/70">
                S2MBO
              </p>
              <p className="mt-2 text-sm font-semibold text-white/90">
                {monthlyFee
                  ? `${formatDhPerMonth(monthlyFee)}`
                  : "Abonnement mensuel"}
              </p>
            </div>
          )}
        </div>
        <div className="mt-4 h-1 rounded-full bg-brand" />
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
  highlight,
}: {
  label: string;
  value: string;
  bold?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={`${bold ? "font-semibold" : ""} ${highlight ? "text-base font-semibold text-brand" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
