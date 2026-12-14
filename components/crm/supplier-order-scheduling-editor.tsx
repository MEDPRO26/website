"use client";

import {useState} from "react";
import {useMutation} from "convex/react";
import {Calendar, Clock, Loader2, Pencil, Plus, Trash2} from "lucide-react";
import {toast} from "sonner";
import {api} from "@/convex/_generated/api";
import type {Id} from "@/convex/_generated/dataModel";
import {Button} from "@/components/ui/button";
import {Label} from "@/components/ui/label";
import {Checkbox} from "@/components/ui/checkbox";
import {normalizeRentalSchedule, UNCONFIRMED_RENTAL_SLOT} from "@/lib/crm/supplier-scheduling";
import {FrenchDatePicker} from "@/components/ui/french-date-picker";
import {FrenchTimePicker} from "@/components/ui/french-time-picker";
import {ALL_DAY_SLOT_LABEL, formatDesiredDateRange, formatTimeSlots, normalizeServiceSchedule,
  parseDesiredDateRangeToIso, parseSlotToTimeSlotInput, type TimeSlotInput} from "@/lib/crm/order-scheduling";

type Props = {orderId: Id<"orders">; desiredDate?: string | null; slot?: string | null; readOnly?: boolean; isRental?: boolean; datesLocked?: boolean; onSaved?: () => void};

export function SupplierOrderSchedulingEditor({orderId, desiredDate, slot, readOnly=false, isRental=false, datesLocked=false, onSaved}: Props) {
  const update = useMutation(api.supplierPortal.updateOrderScheduling);
  const complete = Boolean(desiredDate?.trim() && slot?.trim());
  const [editing, setEditing] = useState(!complete && !isRental);
  const initialDates = parseDesiredDateRangeToIso(desiredDate);
  const [dateFrom, setDateFrom] = useState(initialDates.from);
  const [dateTo, setDateTo] = useState(initialDates.to);
  const initialSlots = () => (slot?.trim() ? slot.split(/\s*;\s*/) : [""]).map(parseSlotToTimeSlotInput);
  const [slots, setSlots] = useState<TimeSlotInput[]>(initialSlots);
  const [saving, setSaving] = useState(false);
  const [timeUnconfirmed, setTimeUnconfirmed] = useState(isRental && (!slot?.trim() || slot.trim() === UNCONFIRMED_RENTAL_SLOT));
  function patchSlot(index: number, fields: Partial<TimeSlotInput>) {
    setSlots(current => current.map((value,i) => i === index ? {...value,...fields} : value));
  }
  function cancel() {
    setDateFrom(initialDates.from);setDateTo(initialDates.to);setSlots(initialSlots());setTimeUnconfirmed(isRental && (!slot?.trim() || slot.trim() === UNCONFIRMED_RENTAL_SLOT));setEditing(false);
  }
  async function save() {
    let schedule;
    try {
      if (!dateFrom || !dateTo) throw new Error("Indiquez la période confirmée avec le client (du et au).");
      // Validate each row before formatting so an empty row can never silently disappear.
      if (!timeUnconfirmed && slots.some(value => !value.allDay && (!value.from || !value.to))) throw new Error("Complétez chaque créneau horaire.");
      const normalize = isRental ? normalizeRentalSchedule : normalizeServiceSchedule;
      schedule = normalize(formatDesiredDateRange(dateFrom,dateTo) ?? "",timeUnconfirmed ? UNCONFIRMED_RENTAL_SLOT : formatTimeSlots(slots) ?? "");
    } catch(error) {toast.error(error instanceof Error ? error.message : "Planning invalide.");return;}
    setSaving(true);
    try {
      await update({orderId,...schedule});
      toast.success("Date et créneaux mis à jour.");setEditing(false);onSaved?.();
    } catch(error) {toast.error(error instanceof Error ? error.message : "Impossible de modifier le planning.");}
    finally {setSaving(false);}
  }
  if (readOnly) return null;
  if (!editing) return <Button type="button" variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" />Modifier les dates et horaires</Button>;
  return <div className="space-y-4 rounded-xl border border-brand/20 bg-brand/5 p-4">
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold"><Calendar className="size-4" />{complete ? "Modifier le planning à la demande du client" : "Période à confirmer avec le client"}</p>
      {datesLocked ? <p className="mt-1 text-sm text-muted-foreground">Un règlement est déjà enregistré : vous pouvez modifier l’horaire de livraison. Pour changer les dates, contactez S2MBO.</p> : null}
      <p className="mt-1 text-sm text-muted-foreground">Confirmez les nouvelles dates et heures avec le client. Les quantités et montants du devis non réglé sont recalculés selon les tarifs enregistrés. Une offre déjà envoyée reste dans l’historique ; la nouvelle offre reste en brouillon.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label htmlFor="service-date-from">Date de début *</Label><FrenchDatePicker id="service-date-from" value={dateFrom} onChange={setDateFrom} placeholder="Date de début" disabled={saving || datesLocked} /></div>
      <div className="space-y-1.5"><Label htmlFor="service-date-to">Date de fin *</Label><FrenchDatePicker id="service-date-to" value={dateTo} onChange={setDateTo} min={dateFrom || undefined} placeholder="Date de fin" disabled={saving || datesLocked} /></div>
    </div>
    {isRental ? <div className="flex items-center gap-2"><Checkbox id="rental-time-unconfirmed" checked={timeUnconfirmed} disabled={saving} onCheckedChange={checked => setTimeUnconfirmed(checked === true)} /><Label htmlFor="rental-time-unconfirmed">Horaire à confirmer avec le client</Label></div> : null}
    {!timeUnconfirmed ? slots.map((value,index) => <div key={index} className="space-y-3 rounded-lg border border-border/60 p-3">
      <p className="flex items-center gap-2 text-sm font-medium"><Clock className="size-4" />Créneau {index+1}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={value.allDay ? "default" : "outline"} disabled={saving} onClick={() => setSlots([{from:"",to:"",allDay:true}])}>{ALL_DAY_SLOT_LABEL}</Button>
        <Button type="button" size="sm" variant={!value.allDay ? "default" : "outline"} disabled={saving} onClick={() => patchSlot(index,{allDay:false})}>Horaire précis</Button>
        {slots.length > 1 ? <Button type="button" size="sm" variant="ghost" disabled={saving} aria-label={`Supprimer le créneau ${index+1}`} onClick={() => setSlots(current => current.filter((_,i) => i !== index))}><Trash2 className="size-4" /></Button> : null}
      </div>
      {!value.allDay ? <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor={`service-time-from-${index}`}>Heure de début *</Label><FrenchTimePicker id={`service-time-from-${index}`} value={value.from} onChange={from => patchSlot(index,{from})} disabled={saving} /></div>
        <div className="space-y-1.5"><Label htmlFor={`service-time-to-${index}`}>Heure de fin *</Label><FrenchTimePicker id={`service-time-to-${index}`} value={value.to} onChange={to => patchSlot(index,{to})} min={value.from || undefined} disabled={saving} /></div>
      </div> : null}
    </div>) : null}
    {!timeUnconfirmed && !slots.some(value => value.allDay) && slots.length < 8 ? <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setSlots(current => [...current,{from:"",to:"",allDay:false}])}><Plus className="size-4" />Ajouter un créneau</Button> : null}
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={saving} onClick={() => void save()}>{saving ? <Loader2 className="size-4 animate-spin" /> : null}{saving ? "Enregistrement…" : "Enregistrer les modifications"}</Button>
      {complete || isRental ? <Button type="button" variant="outline" disabled={saving} onClick={cancel}>Annuler</Button> : null}
    </div>
  </div>;
}
