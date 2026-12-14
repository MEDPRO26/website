"use client";

import { useMemo, useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatMad, supplierTotal } from "@/lib/crm/pricing";
import {
  estimatePrestationTotalHours,
  isLocationOrderType,
  isServiceOrderType,
  parseDurationDays,
  parseSlotHoursPerDay,
  prestationModeLabel,
  type PrestationPricingMode,
} from "@/lib/crm/order-scheduling";
import { commissionFrequency } from "@/lib/crm/recurring-commissions";
import { defaultRentalCommissionFrequency, rentalBillingQuantityForOrder, rentalRateTotal, formatRentalCommissionRate, type RentalCommissionFrequency } from "@/lib/crm/rental-commission";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type SupplierQuoteFormProps = {
  orderId: Id<"orders">;
  orderType?: string;
  orderDuration?: string;
  orderDesiredDate?: string;
  orderBillingStartDate?: string;
  rentalCommissionFrequency?: RentalCommissionFrequency;
  orderSlot?: string;
  schedulingComplete?: boolean;
  existingQuote?: {
    basePrice: number;
    rentalUnitPrice?: number;
    rentalBillingQuantity?: number;
    deliveryFee: number;
    installFee: number;
    otherFee: number;
    commissionAmount?: number;
    commissionFrequency?: RentalCommissionFrequency;
    commissionDailyDays?: number;
    commissionHourlyHours?: number;
    commissionMonthlyPeriods?: number;
    pricingMode?: PrestationPricingMode;
    unitPrice?: number;
    quantity?: number;
    serviceInclusions?: string;
    notes?: string;
    status: string;
  } | null;
  variant?: "default" | "sidebar";
  readOnly?: boolean;
  onSubmitted?: () => void;
  onUnavailable?: () => void;
  onCancelledByClient?: () => void;
};

export function SupplierQuoteForm(props: SupplierQuoteFormProps) {
  const version = JSON.stringify([props.orderId, props.existingQuote, props.orderDuration, props.orderDesiredDate, props.orderBillingStartDate, props.orderSlot, props.rentalCommissionFrequency]);
  return <SupplierQuoteFormFields key={version} {...props} />;
}

function SupplierQuoteFormFields({
  orderId,
  orderType,
  orderDuration,
  orderDesiredDate,
  orderBillingStartDate,
  rentalCommissionFrequency,
  orderSlot,
  schedulingComplete = true,
  existingQuote,
  variant = "default",
  readOnly = false,
  onSubmitted,
  onUnavailable,
  onCancelledByClient,
}: SupplierQuoteFormProps) {
  const submitQuote = useMutation(api.supplierPortal.submitQuote);
  const markUnavailable = useMutation(api.supplierPortal.markUnavailable);
  const cancelByClient = useMutation(api.supplierPortal.cancelByClient);


  const isService = isServiceOrderType(orderType);
  const isLocation = isLocationOrderType(orderType);
  const [rentalFrequency, setRentalFrequency] = useState<RentalCommissionFrequency>(() => isService && existingQuote?.pricingMode === "flat" && existingQuote.status !== "submitted" ? "flat" : defaultRentalCommissionFrequency(orderDuration, existingQuote, rentalCommissionFrequency));
  const isFlat = isService && rentalFrequency === "flat";
  const isHourly = isService && rentalFrequency === "hourly";
  const isDaily = (isLocation || isService) && rentalFrequency === "daily";
  const isMonthly = (isLocation || isService) ? rentalFrequency === "monthly" : commissionFrequency(orderType ?? "") === "monthly";
  const rentalDays = existingQuote?.status === "submitted" && existingQuote?.commissionFrequency === "daily" ? existingQuote.commissionDailyDays : parseDurationDays(orderDuration, orderDesiredDate);
  const rateLabel = isFlat ? "Honoraire forfaitaire S2MBO" : isHourly ? "Honoraire horaire S2MBO" : isDaily ? "Honoraire journalier S2MBO" : isMonthly ? "Honoraire mensuel S2MBO" : "Honoraire de S2MBO";
  const isLegacyRentalQuote = isLocation && existingQuote?.status === "submitted" && existingQuote?.rentalUnitPrice === undefined;
  const rentalQuantity = !isLocation ? 1 : existingQuote?.status === "submitted" && existingQuote?.commissionFrequency === rentalFrequency && existingQuote.rentalBillingQuantity !== undefined
    ? existingQuote.rentalBillingQuantity : isDaily ? rentalDays : rentalBillingQuantityForOrder("monthly", orderDuration, orderDesiredDate, orderBillingStartDate);
  const rentalQuantityLabel = `${rentalQuantity ?? "—"} ${isDaily ? "jours" : "mois"}`;
  const legacyServiceQuote = isService && existingQuote?.status === "submitted" && existingQuote?.commissionFrequency === undefined;
  const monthlyCommissionPeriods = existingQuote?.status === "submitted" && existingQuote.commissionMonthlyPeriods !== undefined ? existingQuote.commissionMonthlyPeriods : legacyServiceQuote ? 1 : rentalBillingQuantityForOrder("monthly", orderDuration, orderDesiredDate, orderBillingStartDate);
  const durationDays = parseDurationDays(orderDuration, orderDesiredDate);
  const hoursPerDay = parseSlotHoursPerDay(orderSlot);
  const estimatedTotalHours = estimatePrestationTotalHours(
    orderDuration,
    orderDesiredDate,
    orderSlot
  );

  const initialPricingMode = existingQuote?.pricingMode ?? (isFlat ? "flat" : isHourly ? "hour" : isService && isMonthly ? "month" : "day");
  const [pricingMode, setPricingMode] = useState<PrestationPricingMode>(initialPricingMode);
  const [unitPrice, setUnitPrice] = useState(existingQuote?.unitPrice !== undefined ? String(existingQuote.unitPrice) : "");
  const [quantity, setQuantity] = useState(() => isService && existingQuote?.status !== "submitted" && (initialPricingMode === "day" || initialPricingMode === "month") ? defaultQuantityForMode(initialPricingMode) : existingQuote?.quantity !== undefined ? String(existingQuote.quantity) : isService ? defaultQuantityForMode(initialPricingMode) : "");
  const [basePrice, setBasePrice] = useState(existingQuote ? existingQuote.rentalUnitPrice !== undefined ? String(existingQuote.rentalUnitPrice) : isLocation && !isLegacyRentalQuote ? "" : String(existingQuote.basePrice) : "");
  const [deliveryFee, setDeliveryFee] = useState(String(existingQuote?.deliveryFee ?? 0));
  const [installFee, setInstallFee] = useState(String(existingQuote?.installFee ?? 0));
  const [otherFee, setOtherFee] = useState(String(existingQuote?.otherFee ?? 0));
  const [commissionAmount, setCommissionAmount] = useState(existingQuote?.commissionAmount !== undefined && (!isLocation && !isService || existingQuote.status === "submitted" || existingQuote.commissionFrequency !== undefined) ? String(existingQuote.commissionAmount) : "");
  const [serviceInclusions, setServiceInclusions] = useState(existingQuote?.serviceInclusions ?? "");
  const [notes, setNotes] = useState(existingQuote?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [quantityTouched, setQuantityTouched] = useState(existingQuote?.quantity !== undefined);

  const isSubmitted = existingQuote?.status === "submitted" || readOnly;
  const isSidebar = variant === "sidebar";

  function defaultQuantityForMode(mode: PrestationPricingMode) {
    if (mode === "hour" && estimatedTotalHours != null) {
      return String(estimatedTotalHours);
    }
    if (mode === "day" && durationDays != null) {
      return String(durationDays);
    }
    if (mode === "month") return String(rentalBillingQuantityForOrder("monthly", orderDuration, orderDesiredDate, orderBillingStartDate));
    if (mode === "flat") return "1";
    return "";
  }

  const computedServiceTotal = useMemo(() => {
    if (!isService) {
      return 0;
    }
    const unit = Number(unitPrice) || 0;
    const qty = pricingMode === "flat" ? 1 : Number(quantity) || 0;
    return Number.isFinite(unit) && unit >= 0 && Number.isFinite(qty) && qty > 0 ? rentalRateTotal(unit, qty) : 0;
  }, [isService, pricingMode, unitPrice, quantity]);

  const commissionHours = existingQuote?.status === "submitted" && existingQuote.commissionFrequency === "hourly" ? existingQuote.commissionHourlyHours : pricingMode === "hour" ? Number(quantity) : estimatedTotalHours;

  const preview = useMemo(() => {
    const rentalRate = Math.max(0, Number(basePrice) || 0);
    const resolvedBase = isService ? computedServiceTotal
      : isLocation && !isLegacyRentalQuote ? rentalQuantity ? rentalRateTotal(rentalRate, rentalQuantity) : 0
      : rentalRate;
    const total = supplierTotal({
      basePrice: resolvedBase,
      deliveryFee: isService ? 0 : Number(deliveryFee) || 0,
      installFee: isService ? 0 : Number(installFee) || 0,
      otherFee: isService ? 0 : Number(otherFee) || 0,
    });
    const rate = Math.max(0, Number(commissionAmount) || 0);
    const commission = isHourly ? Math.round(rate * (commissionHours ?? 0) * 100) / 100 : isDaily ? Math.round(rate * (rentalDays ?? 0) * 100) / 100 : rate;
    const commissionForPeriod = isMonthly && isService ? rentalRateTotal(rate, monthlyCommissionPeriods)
      : isLocation && isMonthly && !isLegacyRentalQuote && rentalQuantity ? rentalRateTotal(rate, rentalQuantity) : commission;
    const supplierKeep = total - commissionForPeriod;
    return { total, commission, commissionForPeriod, clientPrice: total, supplierKeep, resolvedBase };
  }, [
    isService,
    computedServiceTotal,
    basePrice,
    deliveryFee,
    installFee,
    otherFee,
    commissionAmount,
    isDaily,
    isHourly,
    commissionHours,
    rentalDays,
    rentalQuantity,
    isLocation,
    isMonthly,
    isLegacyRentalQuote,
    monthlyCommissionPeriods,
  ]);

  const basePriceLabel = useMemo(() => {
    const type = orderType?.toLowerCase() ?? "";
    if (type.includes("location")) {
      return isLegacyRentalQuote ? "Prix fournisseur (période complète)"
        : isDaily ? "Prix fournisseur par jour" : "Prix fournisseur par mois";
    }
    if (isService) {
      return "Prix de la prestation";
    }
    return "Prix fournisseur";
  }, [orderType, isDaily, isLegacyRentalQuote, isService]);

  const handleUnavailable = async () => {
    setSubmitting(true);
    try {
      await markUnavailable({ orderId });
      toast.success("Indisponibilité signalée à S2MBO.");
      onUnavailable?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de signaler l'indisponibilité."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelByClient = async () => {
    setSubmitting(true);
    try {
      await cancelByClient({ orderId });
      toast.success("Commande annulée par le client.");
      onCancelledByClient?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible d'annuler la commande."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (isService && !schedulingComplete) {
      toast.error(
        "Indiquez la période et le créneau confirmés avec le client avant de confirmer la prestation."
      );
      return;
    }

    if (isDaily && (!rentalDays || !Number.isSafeInteger(rentalDays))) {
      toast.error("Indiquez une durée de location valide avant de confirmer l’honoraire journalier.");
      return;
    }
    if (isHourly && (!commissionHours || !Number.isFinite(commissionHours) || commissionHours <= 0)) {
      toast.error("Indiquez le nombre d’heures confirmé de la prestation.");
      return;
    }
    const commission = Number(commissionAmount);
    let base = 0;
    let qty: number | undefined;
    let unit: number | undefined;

    if (isService) {
      unit = Number(unitPrice);
      if (!Number.isFinite(unit) || !unit || unit <= 0) {
        toast.error(
          pricingMode === "flat"
            ? "Indiquez le montant forfaitaire de la prestation."
            : "Indiquez le tarif unitaire de la prestation."
        );
        return;
      }
      if (pricingMode === "flat") {
        base = unit;
        qty = 1;
      } else {
        qty = Number(quantity);
        if (!Number.isFinite(qty) || !qty || qty <= 0) {
          toast.error(
            pricingMode === "hour"
              ? "Indiquez le nombre d'heures."
              : pricingMode === "month" ? "Indiquez le nombre de mois." : "Indiquez le nombre de jours."
          );
          return;
        }
        base = rentalRateTotal(unit, qty);
      }
      if (!serviceInclusions.trim()) {
        toast.error(
          "Décrivez ce que comprend votre prestation (soins, durée journalière, matériel…)."
        );
        return;
      }
    } else {
      base = preview.resolvedBase;
      if (!Number.isFinite(base) || base <= 0) {
        toast.error("Indiquez un prix matériel/service valide.");
        return;
      }
    }

    if (!commissionAmount.trim() || !Number.isFinite(commission) || commission <= 0) {
      toast.error(
        isLocation
          ? "Indiquez l’honoraire S2MBO propre à cette commande."
          : isService
            ? "L'honoraire de S2MBO est obligatoire. Indiquez le montant en MAD avant de confirmer la prestation."
            : "L'honoraire de S2MBO est obligatoire. Indiquez le montant en MAD avant de confirmer la livraison."
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitQuote({
        orderId,
        basePrice: base,
        rentalUnitPrice: isLocation && !isLegacyRentalQuote ? Number(basePrice) : undefined,
        deliveryFee: isService ? 0 : Number(deliveryFee) || 0,
        installFee: isService ? 0 : Number(installFee) || 0,
        otherFee: isService ? 0 : Number(otherFee) || 0,
        commissionAmount: commission,
        commissionFrequency: isLocation || isService ? rentalFrequency : undefined,
        pricingMode: isService ? pricingMode : undefined,
        unitPrice: isService ? unit : undefined,
        quantity: isService ? qty : undefined,
        serviceInclusions: isService
          ? serviceInclusions.trim() || undefined
          : undefined,
        notes: notes.trim() || undefined,
      });
      toast.success(
        isService
          ? "Prestation confirmée — commande clôturée."
          : "Livraison confirmée — commande clôturée."
      );
      onSubmitted?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible d'envoyer le prix."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const confirmLabel = isService
    ? "Confirmer la prestation"
    : "Confirmer la livraison";
  const confirmedLabel = isService
    ? "Prestation confirmée — commande clôturée."
    : "Livraison confirmée — commande clôturée.";

  const priceInputClass = cn(
    "mt-1.5 h-11 text-base font-semibold",
    isSidebar && "rounded-xl border-border/70 bg-muted/20 pr-14"
  );

  const fieldLabelClass = cn(
    "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
    isSidebar && "text-[10px]"
  );

  const modeButtons: { mode: PrestationPricingMode; label: string }[] = [
    { mode: "hour", label: "À l'heure" },
    { mode: "day", label: "À la journée" },
    { mode: "month", label: "Au mois" },
    { mode: "flat", label: "Forfait" },
  ];

  return (
    <div className={cn("space-y-4", isSidebar && "space-y-5")}>
      {isService ? (
        <div className="space-y-4">
          <div>
            <Label className={fieldLabelClass}>Type de tarif *</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {modeButtons.map(({ mode, label }) => (
                <button
                  key={mode}
                  type="button"
                  disabled={isSubmitted}
                  onClick={() => {
                    setPricingMode(mode);
                    setRentalFrequency(mode === "flat" ? "flat" : mode === "hour" ? "hourly" : mode === "day" ? "daily" : "monthly");
                    setQuantity(defaultQuantityForMode(mode));
                    setQuantityTouched(false);
                  }}
                  className={cn(
                    "rounded-xl border px-2 py-2.5 text-xs font-semibold transition-colors",
                    pricingMode === mode
                      ? "border-brand bg-brand/10 text-brand-deep"
                      : "border-border/70 bg-muted/20 text-muted-foreground hover:bg-muted/40",
                    isSubmitted && "opacity-60"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {orderDuration || hoursPerDay != null ? (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {orderDuration ? (
                  <>
                    Durée : <strong>{orderDuration}</strong>
                    {durationDays ? ` (${durationDays} j)` : null}
                  </>
                ) : null}
                {hoursPerDay != null ? (
                  <>
                    {orderDuration ? " · " : null}
                    Créneau : <strong>{hoursPerDay} h/jour</strong>
                  </>
                ) : null}
                {estimatedTotalHours != null ? (
                  <>
                    {" "}
                    → total estimé : <strong>{estimatedTotalHours} h</strong>
                  </>
                ) : null}
              </p>
            ) : null}
          </div>

          <div className={cn(pricingMode === "flat" ? "" : "grid grid-cols-2 gap-3")}>
            <div>
              <Label className={fieldLabelClass} htmlFor="supplier-service-unit-price">
                {pricingMode === "hour"
                  ? "Tarif / heure *"
                  : pricingMode === "day"
                    ? "Tarif / jour *"
                    : pricingMode === "month" ? "Tarif / mois *" : "Montant forfaitaire *"}
              </Label>
              <div className="relative">
                <Input
                  type="number"
                  min={0}
                  className={priceInputClass}
                  id="supplier-service-unit-price"
                  step="0.01"
                  value={unitPrice}
                  disabled={isSubmitted}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder={pricingMode === "flat" ? "Ex. 1200" : "Ex. 80"}
                />
                {isSidebar ? (
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    MAD
                  </span>
                ) : null}
              </div>
            </div>

            {pricingMode !== "flat" ? (
              <div>
                <Label className={fieldLabelClass} htmlFor="supplier-service-quantity">
                  {pricingMode === "hour" ? "Nombre d'heures *" : pricingMode === "month" ? "Nombre de mois *" : "Nombre de jours *"}
                </Label>
                <Input
                  type="number"
                  min={0}
                  step={pricingMode === "hour" ? 0.25 : 1}
                  className={priceInputClass}
                  id="supplier-service-quantity"
                  value={quantity}
                  disabled={isSubmitted || pricingMode === "day" || pricingMode === "month"}
                  onChange={(e) => {
                    setQuantityTouched(true);
                    setQuantity(e.target.value);
                  }}
                  placeholder={
                    pricingMode === "hour" && estimatedTotalHours != null
                      ? String(estimatedTotalHours)
                      : pricingMode === "day" && durationDays
                        ? String(durationDays)
                        : "Ex. 8"
                  }
                />
              </div>
            ) : null}
          </div>

          {pricingMode === "hour" &&
          hoursPerDay != null &&
          durationDays != null &&
          !quantityTouched ? (
            <p className="text-xs text-muted-foreground">
              Calculé automatiquement : {hoursPerDay} h/jour × {durationDays}{" "}
              jours = {estimatedTotalHours} h (modifiable).
            </p>
          ) : null}

          {pricingMode !== "flat" && (Number(unitPrice) > 0 || Number(quantity) > 0) ? (
            <p className="rounded-lg bg-brand/5 px-3 py-2 text-xs text-brand-deep">
              {Number(unitPrice) || 0} MAD {prestationModeLabel(pricingMode)} ×{" "}
              {Number(quantity) || 0}{" "}
              {pricingMode === "hour" ? "h" : pricingMode === "month" ? "mois" : "j"} ={" "}
              <strong>{formatMad(computedServiceTotal)}</strong>
            </p>
          ) : null}

          <div>
            <Label className={fieldLabelClass}>Prestation comprise *</Label>
            <Textarea
              rows={isSidebar ? 4 : 3}
              className={cn(
                "mt-1.5",
                isSidebar && "rounded-xl border-border/70 bg-muted/20"
              )}
              value={serviceInclusions}
              disabled={isSubmitted}
              onChange={(e) => setServiceInclusions(e.target.value)}
              placeholder="Ex. : Soins infirmiers à domicile, pansements, injections, 4 h/jour, matériel de base inclus…"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Précisez ce que vous incluez — cela varie selon chaque prestataire.
            </p>
          </div>
        </div>
      ) : (
        <div className={cn("grid gap-3", isSidebar ? "grid-cols-1" : "grid-cols-2")}>
          <div className={isSidebar ? "" : "col-span-2 sm:col-span-1"}>
            <Label className={fieldLabelClass} htmlFor="supplier-base-price">{basePriceLabel} *</Label>
            <div className="relative">
              <Input
                type="number"
                min={0}
                id="supplier-base-price"
                step="0.01"
                className={cn(priceInputClass, isLocation && !isLegacyRentalQuote && "pr-24")}
                value={basePrice}
                disabled={isSubmitted}
                onChange={(e) => setBasePrice(e.target.value)}
                placeholder="Ex. 1200"
              />
              {isLocation && !isLegacyRentalQuote ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-primary">DH / {isHourly ? "heure" : isDaily ? "jour" : "mois"}</span> : isSidebar ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">MAD</span> : null}
            </div>
            {isLocation && !isLegacyRentalQuote ? <p className="mt-1.5 text-xs text-muted-foreground">{formatRentalCommissionRate(Number(basePrice) || 0, rentalFrequency)} × {rentalQuantityLabel} = {formatMad(preview.resolvedBase)}, hors livraison et installation.</p> : null}
          </div>

          <div className={cn(isSidebar ? "grid grid-cols-2 gap-3" : "contents")}>
            <div>
              <Label className={fieldLabelClass}>Livraison</Label>
              <div className="relative">
                <Input
                  type="number"
                  min={0}
                  className={priceInputClass}
                  value={deliveryFee}
                  disabled={isSubmitted}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                />
                {isSidebar ? (
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    MAD
                  </span>
                ) : null}
              </div>
            </div>
            <div>
              <Label className={fieldLabelClass}>Installation</Label>
              <div className="relative">
                <Input
                  type="number"
                  min={0}
                  className={priceInputClass}
                  value={installFee}
                  disabled={isSubmitted}
                  onChange={(e) => setInstallFee(e.target.value)}
                />
                {isSidebar ? (
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    MAD
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {!isSidebar ? (
            <div>
              <Label className={fieldLabelClass}>Autres frais (MAD)</Label>
              <Input
                type="number"
                min={0}
                className="mt-1.5"
                value={otherFee}
                disabled={isSubmitted}
                onChange={(e) => setOtherFee(e.target.value)}
              />
            </div>
          ) : null}
        </div>
      )}

      {isLocation || isService ? <div>
        <Label className={fieldLabelClass} htmlFor="rental-commission-frequency">{isService ? "Facturation de la prestation et de l’honoraire" : "Mode de location"}</Label>
        <Select value={rentalFrequency} disabled={isSubmitted} onValueChange={value => {
          setRentalFrequency(value as RentalCommissionFrequency);
          if (isService) {
            const mode = value === "flat" ? "flat" : value === "hourly" ? "hour" : value === "daily" ? "day" : "month";
            setPricingMode(mode);setQuantity(defaultQuantityForMode(mode));setQuantityTouched(false);
          }
        }}>
          <SelectTrigger id="rental-commission-frequency" className="mt-1.5 w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{isService ? <><SelectItem value="hourly">Horaire — par heure</SelectItem><SelectItem value="flat">Forfait — une seule fois</SelectItem></> : null}<SelectItem value="daily">Journalier — par jour</SelectItem><SelectItem value="monthly">Mensuel — par mois</SelectItem></SelectContent>
        </Select>
      </div> : null}

      <div>
        <Label className={fieldLabelClass} htmlFor="supplier-commission-amount">{rateLabel} *</Label>
        <div className="relative">
          <Input
            type="number"
            min={0}
            id="supplier-commission-amount"
            step="0.01"
            className={cn(priceInputClass, (isMonthly || isDaily || isHourly) && "pr-24")}
            value={commissionAmount}
            disabled={isSubmitted}
            onChange={(e) => setCommissionAmount(e.target.value)}
            placeholder={isMonthly ? "Ex. 200" : "Ex. 180"}
          />
          {isMonthly || isDaily || isHourly ? (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-primary">
              DH / {isHourly ? "heure" : isDaily ? "jour" : "mois"}
            </span>
          ) : isSidebar ? (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
              MAD
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {isFlat
            ? `Vous reversez ${formatMad(Number(commissionAmount) || 0)} à S2MBO une seule fois pour cette prestation, sans renouvellement.`
            : isHourly
            ? commissionHours && commissionHours > 0
              ? `Vous reversez ${formatRentalCommissionRate(Number(commissionAmount) || 0, "hourly")} × ${commissionHours} heures, soit ${formatMad(preview.commission)} à S2MBO pour cette prestation.`
              : "Renseignez le nombre d’heures confirmé pour calculer l’honoraire horaire."
            : isDaily
            ? rentalDays
              ? `Vous reversez ${formatRentalCommissionRate(Number(commissionAmount) || 0, "daily")} × ${rentalDays} jour${rentalDays > 1 ? "s" : ""}, soit ${formatMad(preview.commission)} à S2MBO pour cette ${isService ? "prestation" : "location"}.`
              : "Renseignez la durée de location pour calculer l’honoraire journalier."
            : isMonthly
              ? commissionAmount && Number(commissionAmount) > 0
                ? `Vous reversez ${formatRentalCommissionRate(Number(commissionAmount), "monthly")} à S2MBO chaque mois pour cette commande.`
                : "Commission propre à cette commande, renouvelée chaque mois pendant sa période."
              : "Montant reversé à S2MBO pour cette commande."}
        </p>
      </div>

      <div>
        <Label className={fieldLabelClass}>
          {isService
            ? "Commentaire (optionnel)"
            : isSidebar
              ? "Commentaires / précisions"
              : "Commentaire (optionnel)"}
        </Label>
        <Textarea
          rows={isSidebar ? (isService ? 2 : 4) : 3}
          className={cn("mt-1.5", isSidebar && "rounded-xl border-border/70 bg-muted/20")}
          value={notes}
          disabled={isSubmitted}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            isService
              ? "Précisions pour S2MBO ou le client…"
              : isSidebar
                ? "Ex. : Matériel de secours inclus…"
                : "Précisions sur le matériel, accessoires inclus…"
          }
        />
      </div>

      <div
        className={cn(
          "space-y-2 text-sm",
          isSidebar
            ? "rounded-xl border border-border/60 bg-muted/20 p-4"
            : "rounded-xl border border-border bg-muted/30 p-4"
        )}
      >
        {isService && pricingMode !== "flat" ? (
          <Row
            label={`Prestation (${prestationModeLabel(pricingMode)})`}
            value={formatMad(preview.resolvedBase)}
          />
        ) : (
          <Row label={isLocation ? "Sous-total location" : "Sous-total"} value={formatMad(isLocation ? preview.resolvedBase : preview.total)} />
        )}
        {isLocation ? <>
          <Row label="Livraison" value={formatMad(Number(deliveryFee) || 0)} />
          <Row label="Installation" value={formatMad(Number(installFee) || 0)} />
          {Number(otherFee) ? <Row label="Autres frais" value={formatMad(Number(otherFee))} /> : null}
        </> : null}
        <Row
          label={isHourly ? `Honoraire S2MBO (${commissionHours ?? "—"} heures)` : isDaily ? `Honoraire S2MBO (${rentalDays ?? "—"} jours)` : rateLabel}
          value={
            isMonthly
              ? formatRentalCommissionRate(preview.commission, "monthly")
              : formatMad(preview.commission)
          }
        />
        {isMonthly && (isLocation && !isLegacyRentalQuote || isService && !legacyServiceQuote) ? <Row label={`Honoraires sur la période (${isService ? `${monthlyCommissionPeriods} mois` : rentalQuantityLabel})`} value={formatMad(preview.commissionForPeriod)} /> : null}
        <Row
          label={preview.supplierKeep < 0 ? "Solde après honoraire" : isMonthly && (isLegacyRentalQuote || legacyServiceQuote) ? "Votre part après la première commission" : "Votre part"}
          value={formatMad(preview.supplierKeep)}
          bold
        />
        <div className="border-t border-border/60 pt-2">
          <Row
            label="Total TTC (client)"
            value={formatMad(preview.clientPrice)}
            highlight
          />
        </div>
        <p className="pt-1 text-xs text-muted-foreground">
          {isFlat
            ? `Forfait unique : ${formatMad(preview.commission)} d’honoraires pour toute la prestation. Aucun renouvellement mensuel.`
            : isMonthly
            ? isLocation && !isLegacyRentalQuote || isService && !legacyServiceQuote
              ? `${formatRentalCommissionRate(Number(commissionAmount) || 0, "monthly")} × ${isService ? `${monthlyCommissionPeriods} mois` : rentalQuantityLabel} = ${formatMad(preview.commissionForPeriod)} pour la période confirmée. Chaque mois commencé est facturé en entier.`
              : `Honoraire mensuel déclaré : ${formatRentalCommissionRate(preview.commission, "monthly")} pour cette commande.`
            : isHourly
              ? `${formatRentalCommissionRate(Number(commissionAmount) || 0, "hourly")} × ${commissionHours ?? "—"} heures = ${formatMad(preview.commission)} pour la période confirmée.`
              : isDaily
              ? `${formatRentalCommissionRate(Number(commissionAmount) || 0, "daily")} × ${rentalDays ?? "—"} jours = ${formatMad(preview.commission)} pour la période confirmée.`
              : `Vous conservez ${formatMad(preview.supplierKeep)} après honoraire.`}
        </p>
      </div>

      {preview.supplierKeep < 0 ? <p className="rounded-xl bg-warning-soft p-3 text-sm text-foreground">L’honoraire total dépasse le montant client de {formatMad(-preview.supplierKeep)}.</p> : null}

      {isSubmitted ? (
        <p
          className={cn(
            "rounded-xl px-3 py-2.5 text-sm text-success",
            isSidebar ? "bg-success-soft text-center" : "bg-success-soft"
          )}
        >
          {readOnly && !existingQuote
            ? "Cette commande n'accepte plus de nouveau prix."
            : confirmedLabel}
        </p>
      ) : isSidebar ? (
        <div className="space-y-3">
          {isService && !schedulingComplete ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              Complétez la période et le créneau confirmés avec le client dans
              l&apos;aperçu de la demande avant de confirmer la prestation.
            </p>
          ) : null}
          <Button
            className="h-12 w-full rounded-xl bg-[#0f172a] text-base font-semibold hover:bg-[#1e293b]"
            disabled={submitting || (isService && !schedulingComplete)}
            onClick={() => void handleSubmit()}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Confirmation…
              </>
            ) : (
              <>
                <PackageCheck className="size-4" />
                {confirmLabel}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-xl border-brand/30 text-base font-semibold text-brand hover:bg-brand/5"
            disabled={submitting}
            onClick={() => void handleUnavailable()}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Envoi…
              </>
            ) : (
              "Non disponible"
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-xl border-status-error/30 text-base font-semibold text-status-error hover:bg-status-error/10 hover:text-status-error"
            disabled={submitting}
            onClick={() => void handleCancelByClient()}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Envoi…
              </>
            ) : (
              "Commande annulée par client"
            )}
          </Button>
        </div>
      ) : (
        <Button
          className="w-full"
          disabled={submitting || (isService && !schedulingComplete)}
          onClick={() => void handleSubmit()}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Confirmation…
            </>
          ) : (
            confirmLabel
          )}
        </Button>
      )}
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
        className={cn(
          bold && "font-semibold",
          highlight && "text-lg font-bold text-brand-deep"
        )}
      >
        {value}
      </span>
    </div>
  );
}
