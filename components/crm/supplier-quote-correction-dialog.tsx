"use client";

import {useState} from "react";
import {useMutation, useQuery} from "convex/react";
import type {FunctionReturnType} from "convex/server";
import {Loader2} from "lucide-react";
import {toast} from "sonner";
import {api} from "@/convex/_generated/api";
import type {Id} from "@/convex/_generated/dataModel";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter} from "@/components/ui/dialog";
import {formatMad} from "@/lib/crm/pricing";
import {rentalRateTotal} from "@/lib/crm/rental-commission";

type Correction = NonNullable<FunctionReturnType<typeof api.supplierQuoteCorrections.get>>;

export function SupplierQuoteCorrectionDialog({quoteId, onClose, onSaved}: {quoteId: Id<"orderSupplierQuotes"> | null; onClose: () => void; onSaved: () => void}) {
  const data = useQuery(api.supplierQuoteCorrections.get, quoteId ? {quoteId} : "skip");
  const [busy, setBusy] = useState(false);
  return <Dialog open={quoteId !== null} onOpenChange={open => {if (!open && !busy) onClose();}}><DialogContent className="max-h-[90dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>Corriger les montants{data ? ` — ${data.orderRef}` : ""}</DialogTitle>
      <DialogDescription>Vérifiez les montants convenus avec le client. Les totaux utilisent la durée confirmée de la commande. Une offre corrigée est préparée en brouillon pour S2MBO.</DialogDescription></DialogHeader>
    {data === undefined ? <p className="text-sm text-muted-foreground">Chargement du devis…</p> : !data ? <p className="text-sm text-muted-foreground">Devis introuvable.</p> : !data.canEdit ? <p className="text-sm text-muted-foreground">{data.blockedReason}</p>
      : <SupplierQuoteCorrectionForm key={data.quoteId} data={data} onClose={onClose} onSaved={onSaved} onSavingChange={setBusy} />}
  </DialogContent></Dialog>;
}

export function SupplierQuoteCorrectionForm({data, onClose, onSaved, onSavingChange}: {data: Correction; onClose: () => void; onSaved: () => void; onSavingChange?: (saving: boolean) => void}) {
  const correct = useMutation(api.supplierQuoteCorrections.correct);
  // Keep the version the partner started editing; concurrent corrections must not be overwritten.
  const [initial] = useState(data);
  const [price, setPrice] = useState(String(data.price));
  const [feeRate, setFeeRate] = useState(String(data.feeRate));
  const [deliveryFee, setDeliveryFee] = useState(String(data.deliveryFee));
  const [installFee, setInstallFee] = useState(String(data.installFee));
  const [otherFee, setOtherFee] = useState(String(data.otherFee));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const amount = Number(price), fee = Number(feeRate), extras = [deliveryFee, installFee, otherFee].map(Number);
  let valid = Boolean(price.trim() && feeRate.trim()) && Number.isFinite(amount) && amount > 0 && Number.isFinite(fee) && fee > 0 && extras.every(n => Number.isFinite(n) && n >= 0);
  let total = 0, commission = 0;
  if (valid) {
    try {
      total = rentalRateTotal(amount, initial.priceQuantity) + extras.reduce((sum, n) => sum + n, 0);
      commission = rentalRateTotal(fee, initial.feeQuantity);
      if (!Number.isFinite(total)) valid = false;
    } catch {valid = false;}
  }
  if (!valid) {total = 0; commission = 0;}
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !reason.trim()) return;
    setSaving(true);onSavingChange?.(true);
    try {
      await correct({quoteId: initial.quoteId, expectedRevision: initial.revision, price: amount, feeRate: fee,
        deliveryFee: extras[0], installFee: extras[1], otherFee: extras[2], reason: reason.trim()});
      toast.success("Montants corrigés. Les honoraires sont à jour.");onSaved();
    } catch (error) {toast.error(error instanceof Error ? error.message : "Impossible de corriger les montants.");}
    finally {setSaving(false);onSavingChange?.(false);}
  }
  return <form onSubmit={event => void save(event)} className="space-y-4">
    <div className="space-y-1.5"><Label htmlFor="correction-price">{initial.priceLabel} (MAD) *</Label><Input id="correction-price" type="number" min="0.01" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} disabled={saving} /><p className="text-xs text-muted-foreground">Quantité confirmée : {initial.priceQuantity.toLocaleString("fr-FR")}</p></div>
    <div className="space-y-1.5"><Label htmlFor="correction-fee">{initial.feeLabel} (MAD) *</Label><Input id="correction-fee" type="number" min="0.01" step="0.01" required value={feeRate} onChange={e => setFeeRate(e.target.value)} disabled={saving} /><p className="text-xs text-muted-foreground">Quantité pour l’honoraire : {initial.feeQuantity.toLocaleString("fr-FR")}</p></div>
    {initial.feesEditable ? <div className="grid gap-3 sm:grid-cols-3">{([
      {id:"delivery", label:"Livraison", value:deliveryFee, set:setDeliveryFee}, {id:"install", label:"Installation", value:installFee, set:setInstallFee}, {id:"other", label:"Autres frais", value:otherFee, set:setOtherFee},
    ]).map(field => <div key={field.id} className="space-y-1.5"><Label htmlFor={`correction-${field.id}`}>{field.label} (MAD)</Label><Input id={`correction-${field.id}`} type="number" min="0" step="0.01" value={field.value} onChange={e => field.set(e.target.value)} disabled={saving} /></div>)}</div> : null}
    <div className="space-y-1.5"><Label htmlFor="correction-reason">Motif de la correction *</Label><Input id="correction-reason" value={reason} onChange={e => setReason(e.target.value)} required maxLength={500} placeholder="Ex. : erreur de saisie du tarif" disabled={saving} /></div>
    <div className="space-y-1 rounded-xl border border-border p-3 text-sm"><p>Total client : <strong>{formatMad(total)}</strong></p><p>Honoraire S2MBO sur la période : <strong>{formatMad(commission)}</strong></p><p>Votre part : <strong>{formatMad(total - commission)}</strong></p></div>
    {valid && commission > total ? <p className="text-sm text-destructive">L’honoraire S2MBO dépasse le prix client. Vérifiez les tarifs.</p> : null}
    <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Annuler</Button><Button type="submit" disabled={saving || !valid || !reason.trim() || commission > total}>{saving ? <Loader2 className="size-4 animate-spin" /> : null}{saving ? "Enregistrement…" : "Enregistrer la correction"}</Button></DialogFooter>
  </form>;
}
