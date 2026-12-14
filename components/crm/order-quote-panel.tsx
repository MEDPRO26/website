"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatRentalCommissionRate, type RentalCommissionFrequency } from "@/lib/crm/rental-commission";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdminSession } from "@/hooks/use-admin-session";
import { Tag } from "@/components/dashboard/status-badge";
import { Separator } from "@/components/ui/separator";
import { formatDhPerMonth, formatMad } from "@/lib/crm/pricing";
import { commissionFrequency } from "@/lib/crm/recurring-commissions";
import { prestationModeLabel, type PrestationPricingMode } from "@/lib/crm/order-scheduling";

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
  const monthlyFee = pricing?.commissionAmount ?? 0;
  const frequency = commissionFrequency(orderType ?? "", quote ?? undefined);
  const isMonthly = frequency === "monthly";
  const billingChoice = quoteData.isRental || quoteData.isService ? <RentalCommissionChoice key={JSON.stringify([orderId, quoteData.rentalCommissionFrequency, quote?.commissionAmount, quote?.rentalUnitPrice, quote?.unitPrice, quote?.pricingMode, quote?.quantity, quote?.rentalBillingQuantity, quoteData.rentalCommissionDays, quoteData.rentalMonthlyQuantity, quoteData.serviceEstimatedHours])}
    orderId={orderId} frequency={quoteData.rentalCommissionFrequency} days={quoteData.rentalCommissionDays}
    hours={quoteData.serviceEstimatedHours} monthlyQuantity={quoteData.rentalMonthlyQuantity} rate={quote?.commissionAmount} initialUnitPrice={quoteData.isService ? quote?.unitPrice : quote?.rentalUnitPrice} hasQuote={Boolean(quote)} isService={quoteData.isService} serviceMode={quote?.pricingMode} serviceQuantity={quote?.quantity} /> : null;

  if (waitingForSupplier) {
    return (
      <div className="rounded-lg border border-dashed border-warning/40 bg-warning-soft/30 p-4 text-sm">
        {billingChoice}
        <p className="font-medium text-foreground">En attente du prix fournisseur</p>
        <p className="mt-1 text-muted-foreground">
          {quoteData.supplier?.name ?? "Le fournisseur"} doit confirmer son prix
          {" et la commission"} depuis l&apos;espace{" "}
          <strong>/supplier</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <div className="space-y-2 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm">
        {billingChoice}
        <Row label={quoteData.isRental ? "Sous-total location" : quoteData.isService ? "Sous-total prestation" : "Prix matériel/service"} value={formatMad(quote!.basePrice)} />
        {quote!.rentalUnitPrice !== undefined ? <p className="text-xs text-muted-foreground">{formatRentalCommissionRate(quote!.rentalUnitPrice, quote!.commissionFrequency ?? "monthly")} × {quote!.rentalBillingQuantity} {frequency === "daily" ? "jours" : "mois"} = {formatMad(quote!.basePrice)}</p> : null}
        {quoteData.isService && quote!.unitPrice !== undefined && quote!.pricingMode ? <p className="text-xs text-muted-foreground">{formatMad(quote!.unitPrice)} {prestationModeLabel(quote!.pricingMode)} × {quote!.quantity ?? 1} = {formatMad(quote!.basePrice)}</p> : null}
        <Row label="Livraison" value={formatMad(quote!.deliveryFee)} />
        <Row label="Installation" value={formatMad(quote!.installFee)} />
        <Row label="Autres frais" value={formatMad(quote!.otherFee)} />
        <Separator />
        {isMonthly ? (
          <>
            {monthlyFee ? (
              <Row
                label="Commission mensuelle de cette commande"
                value={`${formatDhPerMonth(monthlyFee)}`}
                highlight
              />
            ) : null}
            <p className="text-xs text-muted-foreground">
              Cette commission appartient à cette commande et se renouvelle chaque mois pendant sa période.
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
        {quote!.rentalBillingQuantity !== undefined || quote!.commissionMonthlyPeriods !== undefined || frequency === "daily" || frequency === "hourly" || frequency === "flat" ? <>
          {isMonthly ? <Row label="Honoraires sur la période confirmée" value={formatMad(pricing!.commissionForPeriod)} /> : null}
          <Row label="Part fournisseur sur la période" value={formatMad(pricing!.finalPrice - pricing!.commissionForPeriod)} />
        </> : null}
        {frequency === "flat" ? <p className="text-xs text-muted-foreground">Honoraire forfaitaire unique : {formatMad(pricing!.commissionAmount)} pour toute la prestation, sans renouvellement.</p> : null}
        {frequency === "hourly" ? <p className="text-xs text-muted-foreground">{formatRentalCommissionRate(quote!.commissionAmount ?? 0, "hourly")} × {quote!.commissionHourlyHours} heures = {formatMad(pricing!.commissionAmount)} pour la période confirmée.</p> : null}
        {frequency === "daily" ? <p className="text-xs text-muted-foreground">{formatRentalCommissionRate(quote!.commissionAmount ?? 0, "daily")} × {quote!.commissionDailyDays} jours = {formatMad(pricing!.commissionAmount)} pour la période confirmée.</p> : null}
        {quote!.notes ? (
          <p className="pt-2 text-xs italic text-muted-foreground">
            Note fournisseur : {quote!.notes}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Confirmé par {quoteData.supplier?.name}
        </p>
        {isMonthly ? (
          <Tag tone="info">Commission mensuelle par commande</Tag>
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
          {!isMonthly ? (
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
                  : "Commission mensuelle"}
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

function RentalCommissionChoice({orderId, frequency, days, hours, rate, hasQuote, initialUnitPrice, monthlyQuantity, isService, serviceMode, serviceQuantity}: {
  orderId: Id<"orders">; frequency: RentalCommissionFrequency; days: number | null; hours: number | null; rate?: number; hasQuote: boolean;
  initialUnitPrice?: number; monthlyQuantity: number; isService: boolean; serviceMode?: PrestationPricingMode; serviceQuantity?: number;
}) {
  const {can} = useAdminSession();
  const save = useMutation(api.quotes.setRentalCommissionFrequency);
  const [selected, setSelected] = useState(frequency);
  const [price, setPrice] = useState(initialUnitPrice !== undefined ? String(initialUnitPrice) : "");
  const [saving, setSaving] = useState(false);
  if (!can("quotes.modify_commission")) return null;
  const changed = selected !== frequency || price !== "" && Number(price) !== initialUnitPrice;
  const specialMode = isService && selected !== "hourly" && selected !== "flat" && serviceMode === "hour";
  const hourlyHours = serviceMode === "hour" ? serviceQuantity : hours;
  const quantity = selected === "flat" ? 1 : selected === "hourly" ? hourlyHours : specialMode ? serviceQuantity : selected === "daily" ? days : monthlyQuantity;
  const unitLabel = selected === "flat" ? "forfait" : selected === "hourly" ? "heure" : specialMode ? "heure" : selected === "daily" ? "jour" : "mois";
  async function submit() {
    setSaving(true);
    try {
      await save({orderId, frequency: selected, ...(hasQuote ? isService ? {unitPrice: Number(price)} : {rentalUnitPrice: Number(price)} : {})});
      toast.success("Facturation enregistrée.");
    } catch(error) { toast.error(error instanceof Error ? error.message : "Enregistrement impossible."); }
    finally { setSaving(false); }
  }
  return <div className="mb-4 space-y-2 rounded-lg border border-border p-3">
    <Label htmlFor="admin-rental-commission-frequency">{isService ? "Facturation de la prestation et de l’honoraire" : "Mode de location"}</Label>
    <Select value={selected} disabled={saving} onValueChange={value => setSelected(value as RentalCommissionFrequency)}>
      <SelectTrigger id="admin-rental-commission-frequency" className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent>{isService ? <><SelectItem value="hourly">Horaire — par heure</SelectItem><SelectItem value="flat">Forfait — une seule fois</SelectItem></> : null}<SelectItem value="daily">Journalier — par jour</SelectItem><SelectItem value="monthly">Mensuel — par mois</SelectItem></SelectContent>
    </Select>
    {hasQuote ? <div className="space-y-1">
      <Label htmlFor="admin-rental-unit-price">{isService ? "Tarif prestataire" : "Prix fournisseur"} / {unitLabel}</Label>
      <Input id="admin-rental-unit-price" type="number" min="0" step="0.01" value={price} disabled={saving} placeholder="Indiquez le tarif unitaire confirmé" onChange={event => setPrice(event.target.value)} />
      {price && quantity ? <p className="text-xs text-muted-foreground">{formatMad(Number(price))} / {unitLabel} × {quantity} = {formatMad(Math.round(Number(price) * quantity * 100) / 100)}{isService ? " pour la prestation." : ", hors livraison et installation."}</p> : null}
    </div> : null}
    <p className="text-xs text-muted-foreground">{rate !== undefined ? selected === "flat"
      ? `${formatMad(rate)} d’honoraires une seule fois pour toute la prestation. Aucun renouvellement mensuel.`
      : selected === "hourly"
      ? `${formatRentalCommissionRate(rate, selected)} × ${hourlyHours ?? "—"} heures = ${hourlyHours ? formatMad(Math.round(rate * hourlyHours * 100) / 100) : "heures à renseigner"} d’honoraires.`
      : selected === "daily"
      ? `${formatRentalCommissionRate(rate, selected)} × ${days ?? "—"} jours = ${days ? formatMad(Math.round(rate * days * 100) / 100) : "durée à renseigner"} d’honoraires.`
      : `${formatRentalCommissionRate(rate, selected)} × ${monthlyQuantity} mois = ${formatMad(Math.round(rate * monthlyQuantity * 100) / 100)} d’honoraires pour la période confirmée. Chaque mois commencé est facturé en entier.`
      : hasQuote ? "Le partenaire doit déclarer son honoraire pour appliquer un tarif journalier." : "Le partenaire retrouvera ce choix dans son offre."}</p>
    {changed ? <Button size="sm" disabled={saving || selected === "hourly" && !hourlyHours || selected === "daily" && !days || hasQuote && (!price || !Number.isFinite(Number(price)) || Number(price) <= 0)} onClick={() => void submit()}>{saving ? "Enregistrement…" : "Confirmer cette facturation"}</Button> : null}
  </div>;
}
