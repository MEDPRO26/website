"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tag } from "@/components/dashboard/status-badge";
import type { CommissionOverview } from "@/components/crm/commission-overview-cards";
import { formatMad } from "@/lib/crm/pricing";

type MonthlyRow = CommissionOverview["monthlyRows"][number];
function displayDate(value: string | null) { return value ? value.split("-").reverse().join("/") : "—"; }

export function MonthlyOrderCommissions({ data, canManage, onChanged }: { data: CommissionOverview; canManage: boolean; onChanged: () => void }) {
  const setPeriod = useMutation(api.orderCommissionOverview.setPeriod);
  const markPaid = useMutation(api.orderCommissionOverview.markMonthPaid);
  const [periodTarget,setPeriodTarget] = useState<MonthlyRow | null>(null);
  const [paymentTarget,setPaymentTarget] = useState<MonthlyRow | null>(null);
  const [startDate,setStartDate] = useState("");
  const [endDate,setEndDate] = useState("");
  const [saving,setSaving] = useState(false);
  function editPeriod(row: MonthlyRow) { setStartDate(row.startDate);setEndDate(row.endDate ?? "");setPeriodTarget(row); }
  async function savePeriod() {
    if(!periodTarget)return;setSaving(true);
    try { await setPeriod({quoteId:periodTarget.quoteId,startDate,endDate:endDate || null});setPeriodTarget(null);onChanged();toast.success("Période mensuelle mise à jour."); }
    catch(error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer la période."); }
    finally { setSaving(false); }
  }
  async function savePayment() {
    if(!paymentTarget?.periodDate)return;setSaving(true);
    try { await markPaid({quoteId:paymentTarget.quoteId,periodDate:paymentTarget.periodDate});setPaymentTarget(null);onChanged();toast.success("Cette échéance mensuelle est déclarée réglée."); }
    catch(error) { toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer le règlement."); }
    finally { setSaving(false); }
  }
  return <>
    <p className="mb-3 text-sm text-muted-foreground">Une commission par commande de location ou d’aide médicale, renouvelée à la date anniversaire mensuelle. Une vente reste ponctuelle. L’arrêt d’une commande supprime ses prochaines échéances, sans effacer les mois précédents.</p>
    {data.monthly.inferredStartCount > 0 ? <p className="mb-3 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">Pour {data.monthly.inferredStartCount} ancienne(s) commande(s), le début est repris de la date du devis, faute de date confirmée. Sans date d’arrêt renseignée, la commande reste ouverte : vérifiez sa période si elle est déjà terminée. Les montants non réglés signifient qu’aucun paiement correspondant n’est enregistré dans le CRM.</p> : null}
    {data.monthlyRows.length === 0 ? <Card className="p-6 text-sm text-muted-foreground">Aucune commission mensuelle enregistrée.</Card> : <Card className="overflow-hidden p-0"><div className="relative w-full overflow-x-auto overscroll-x-contain [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1" role="region" aria-label="Tableau des commissions mensuelles" tabIndex={0}><table className="w-full min-w-[64rem] text-sm">
      <caption className="sr-only">Commissions mensuelles par commande pour {data.month}</caption>
      <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="px-4 py-3 font-medium">Commande</th><th className="px-4 py-3 font-medium">Fournisseur</th><th className="px-4 py-3 text-right font-medium">Prix client</th><th className="px-4 py-3 text-right font-medium">Commission / mois</th><th className="px-4 py-3 font-medium">Échéance du mois</th><th className="px-4 py-3 font-medium">Règlement</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead>
      <tbody>{data.monthlyRows.map(row=><tr key={row.quoteId} className="border-b border-border last:border-0">
        <td className="px-4 py-3"><Link className="font-mono text-xs text-brand hover:underline" href={`/admin/orders/${row.orderId}`}>{row.orderRef}</Link><span className="mt-1 block text-xs text-muted-foreground">{row.orderType}</span></td>
        <td className="px-4 py-3">{row.supplierName}</td>
        <td className="whitespace-nowrap px-4 py-3 text-right">
          {row.clientMonthlyPrice != null ? <>
            <span className="font-semibold">{formatMad(row.clientMonthlyPrice)} / mois</span>
            <span className="mt-1 block text-xs text-muted-foreground">Total devis : {typeof row.finalPrice === "number" ? formatMad(row.finalPrice) : "—"}</span>
          </> : <>
            <span className="font-semibold">{typeof row.finalPrice === "number" ? formatMad(row.finalPrice) : "—"}</span>
            <span className="mt-1 block text-xs text-muted-foreground">Total devis</span>
          </>}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{row.periodDate ? `${formatMad(row.amountForMonth)} / mois` : "—"}</td>
        <td className="whitespace-nowrap px-4 py-3"><span>{displayDate(row.periodDate)}</span><span className="mt-1 block text-xs text-muted-foreground">Début : {displayDate(row.startDate)}{row.endDate ? ` · Arrêt : ${displayDate(row.endDate)}` : " · Sans arrêt renseigné"}</span></td>
        <td className="px-4 py-3"><Tag tone={row.state==="paid" ? "success" : row.state==="due" ? "warning" : "neutral"}>{row.state==="paid" ? "Payé" : row.state==="due" ? "Non réglé" : row.state==="upcoming" ? "À venir" : "Sans échéance ce mois"}</Tag>{row.paidAt ? <span className="mt-1 block text-xs text-muted-foreground">Déclaré payé le {new Intl.DateTimeFormat("fr-FR", {timeZone:"Africa/Casablanca",dateStyle:"short",timeStyle:"short"}).format(row.paidAt)}{row.commissionPaymentLabel !== "—" ? ` · ${row.commissionPaymentLabel}` : ""}</span> : null}</td>
        <td className="px-4 py-3"><div className="flex flex-wrap gap-2">{row.hasReceipt ? <MonthlyReceiptButton row={row} /> : null}{canManage ? <Button size="sm" variant="outline" aria-label={`Période / arrêt de ${row.orderRef}`} onClick={()=>editPeriod(row)}>Période / arrêt</Button> : null}{canManage && row.state==="due" ? <Button size="sm" aria-label={`Déclarer payé pour ${row.orderRef}`} onClick={()=>setPaymentTarget(row)}>Déclarer payé</Button> : null}</div></td>
      </tr>)}</tbody>
    </table></div></Card>}
    <Dialog open={periodTarget!==null} onOpenChange={open=>{if(!open&&!saving)setPeriodTarget(null);}}><DialogContent><DialogHeader><DialogTitle>Période de commission — {periodTarget?.orderRef}</DialogTitle><DialogDescription>La commission existante reste inchangée. La date d’arrêt est le premier jour sans nouvelle échéance. Les règlements déjà enregistrés restent visibles.</DialogDescription></DialogHeader>
      <div className="space-y-4"><div><Label htmlFor="commission-start-date">Début de la commission mensuelle</Label><Input id="commission-start-date" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} /></div><div><Label htmlFor="commission-end-date">Arrêt à partir du (facultatif)</Label><Input id="commission-end-date" type="date" value={endDate} min={startDate} onChange={e=>setEndDate(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">Laissez vide tant que la location ou l’aide médicale continue.</p></div></div>
      <DialogFooter><Button variant="outline" disabled={saving} onClick={()=>setPeriodTarget(null)}>Annuler</Button><Button disabled={saving||!startDate} onClick={()=>void savePeriod()}>{saving ? "Enregistrement…" : "Enregistrer la période"}</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={paymentTarget!==null} onOpenChange={open=>{if(!open&&!saving)setPaymentTarget(null);}}><DialogContent><DialogHeader><DialogTitle>Déclarer cette échéance réglée</DialogTitle><DialogDescription>{paymentTarget?.orderRef} — {paymentTarget ? formatMad(paymentTarget.amountForMonth) : ""}, échéance du {displayDate(paymentTarget?.periodDate??null)}. Cette action enregistre le règlement de ce mois uniquement ; elle n’effectue aucun transfert d’argent.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={saving} onClick={()=>setPaymentTarget(null)}>Annuler</Button><Button disabled={saving} onClick={()=>void savePayment()}>{saving ? "Enregistrement…" : "Confirmer le règlement"}</Button></DialogFooter></DialogContent></Dialog>
  </>;
}


function MonthlyReceiptButton({row}: {row: MonthlyRow}) {
  const url = useQuery(api.supplierOrderCommissions.getReceipt, {quoteId:row.quoteId,periodDate:row.periodDate});
  return url ? <Button size="sm" variant="outline" asChild><a href={url} target="_blank" rel="noreferrer">Reçu</a></Button> : null;
}
