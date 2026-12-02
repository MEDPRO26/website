"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2, Undo2, UserRoundSearch } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FrenchDatePicker } from "@/components/ui/french-date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdminSession } from "@/hooks/use-admin-session";
import {
  getOrderRequestKindOptionLabel,
  isOrderRequestKindDisabled,
  ORDER_REQUEST_KIND_LABEL,
  ORDER_REQUEST_KIND_OPTIONS,
  orderRequestItemChoices,
  orderRequestItemLabel,
  orderShowsSchedulingForKind,
  type OrderRequestKind,
} from "@/lib/order-request-kinds";
import {
  formatDesiredDateRange,
  formatDurationFromDateRange,
  formatTimeSlots,
  type TimeSlotInput,
  validateDesiredDateRange,
  validateTimeSlots,
} from "@/lib/crm/order-scheduling";
import { FrenchTimePicker } from "@/components/ui/french-time-picker";
import { SuggestableItemField } from "@/components/suggestable-item-field";
import { MOROCCO_CITY_OPTIONS } from "@/lib/morocco-cities";
import type { OrderStatus } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const SOURCES = [
  "Formulaire site",
  "WhatsApp manuel",
  "Appel téléphonique",
  "Google Maps",
  "Réseaux sociaux",
  "Autre",
];

const CITIES = MOROCCO_CITY_OPTIONS;

type AssignmentMode = "create_only" | "assign_self" | "assign_staff";

const EMPTY_TIME_SLOT: TimeSlotInput = { from: "", to: "", allDay: false };

type FormState = {
  source: string;
  client: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  district: string;
  address: string;
  requestKind: OrderRequestKind;
  item: string;
  desiredDateFrom: string;
  desiredDateTo: string;
  timeSlots: TimeSlotInput[];
  message: string;
  assignmentMode: AssignmentMode;
  assignedStaffId: string;
  supplierId: string;
};

const ADMIN_REQUEST_OPTIONS = { allowService: true } as const;

const INITIAL_FORM: FormState = {
  source: "WhatsApp manuel",
  client: "",
  phone: "",
  whatsapp: "",
  email: "",
  city: "Agadir",
  district: "",
  address: "",
  requestKind: "vente",
  item: "",
  desiredDateFrom: "",
  desiredDateTo: "",
  timeSlots: [{ ...EMPTY_TIME_SLOT }],
  message: "",
  assignmentMode: "assign_self",
  assignedStaffId: "",
  supplierId: "",
};

const CHANNEL_ORDER_KIND: Record<string, OrderRequestKind> = {
  location_materiel: "location",
  aide_domicile: "service",
  garde_soins: "service",
  general: "vente",
};

export function AdminOrdersNewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canQueryAdmin, staff } = useAdminSession();
  const createManual = useMutation(api.orders.createManual);
  const staffList = useQuery(api.staff.list, canQueryAdmin ? {} : "skip");
  const suppliers = useQuery(
    api.suppliers.list,
    canQueryAdmin ? { status: "actif" } : "skip"
  );

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [debouncedPhone, setDebouncedPhone] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPhone(form.phone.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [form.phone]);

  const phoneDigits = debouncedPhone.replace(/\D/g, "");
  const phoneLookup = useQuery(
    api.customers.lookupByPhone,
    canQueryAdmin && phoneDigits.length >= 9
      ? { phone: debouncedPhone }
      : "skip"
  );

  useEffect(() => {
    const phone = searchParams.get("phone");
    const name = searchParams.get("name");
    const source = searchParams.get("source");
    const channelPurpose = searchParams.get("channelPurpose");
    const convId = searchParams.get("conversationId");

    if (!phone && !name && !source && !channelPurpose && !convId) {
      return;
    }

    setForm((current) => ({
      ...current,
      ...(phone ? { phone, whatsapp: phone } : {}),
      ...(name ? { client: name } : {}),
      ...(source ? { source } : {}),
      ...(channelPurpose && CHANNEL_ORDER_KIND[channelPurpose]
        ? {
            requestKind: CHANNEL_ORDER_KIND[channelPurpose],
            item: "",
          }
        : {}),
    }));

    if (convId) {
      setConversationId(convId);
    }
  }, [searchParams]);

  const assignableStaff = useMemo(
    () =>
      (staffList ?? []).filter(
        (member) =>
          member.status === "actif" &&
          (member.role === "assistant" ||
            member.role === "admin" ||
            member.role === "super_admin")
      ),
    [staffList]
  );

  const patch = (updates: Partial<FormState>) => {
    setForm((current) => ({ ...current, ...updates }));
  };

  const updateTimeSlot = (index: number, updates: Partial<TimeSlotInput>) => {
    setForm((current) => ({
      ...current,
      timeSlots: current.timeSlots.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, ...updates } : slot
      ),
    }));
  };

  const addTimeSlot = () => {
    patch({ timeSlots: [...form.timeSlots, { ...EMPTY_TIME_SLOT }] });
  };

  const removeTimeSlot = (index: number) => {
    if (form.timeSlots.length <= 1) {
      return;
    }
    patch({
      timeSlots: form.timeSlots.filter((_, slotIndex) => slotIndex !== index),
    });
  };

  const itemChoices = useMemo(
    () => orderRequestItemChoices(form.requestKind, ADMIN_REQUEST_OPTIONS),
    [form.requestKind]
  );

  const showItemField = !isOrderRequestKindDisabled(
    form.requestKind,
    ADMIN_REQUEST_OPTIONS
  );
  const showScheduling = orderShowsSchedulingForKind(form.requestKind);
  const isServiceRequest = form.requestKind === "service";
  const resolvedItem = form.item.trim();

  const handleRequestKindChange = (kind: OrderRequestKind) => {
    if (isOrderRequestKindDisabled(kind, ADMIN_REQUEST_OPTIONS)) {
      return;
    }
    patch({
      requestKind: kind,
      item: "",
      ...(orderShowsSchedulingForKind(kind)
        ? {}
        : {
            desiredDateFrom: "",
            desiredDateTo: "",
            timeSlots: [{ ...EMPTY_TIME_SLOT }],
          }),
    });
  };

  const validateForm = (): string | null => {
    if (!form.source.trim()) return "Choisissez une source.";
    if (!form.client.trim()) return "Le nom du client est obligatoire.";
    if (!form.phone.trim()) return "Le téléphone est obligatoire.";
    if (!form.city.trim()) return "La ville est obligatoire.";
    if (isOrderRequestKindDisabled(form.requestKind, ADMIN_REQUEST_OPTIONS)) {
      return "Ce type de demande n'est pas encore disponible.";
    }
    if (showItemField && !resolvedItem) {
      return `Indiquez un ${form.requestKind === "service" ? "service" : "matériel"}.`;
    }
    if (form.assignmentMode === "assign_staff" && !form.assignedStaffId) {
      return "Choisissez un assistant.";
    }
    if (showScheduling) {
      const dateError = validateDesiredDateRange(
        form.desiredDateFrom,
        form.desiredDateTo,
        { allowPartial: isServiceRequest }
      );
      if (dateError) {
        return dateError;
      }
      const timeError = validateTimeSlots(form.timeSlots);
      if (timeError) {
        return timeError;
      }
    }
    return null;
  };

  const handleSubmit = async () => {
    const error = validateForm();
    if (error) {
      toast.error(error);
      return;
    }

    setSubmitting(true);
    try {
      const result = await createManual({
        source: form.source,
        client: form.client,
        phone: form.phone,
        whatsapp: form.whatsapp.trim() || undefined,
        email: form.email.trim() || undefined,
        city: form.city,
        district: form.district.trim() || undefined,
        address: form.address.trim() || undefined,
        type: ORDER_REQUEST_KIND_LABEL[form.requestKind],
        item: resolvedItem,
        duration: showScheduling
          ? formatDurationFromDateRange(
              form.desiredDateFrom,
              form.desiredDateTo
            )
          : undefined,
        desiredDate: showScheduling
          ? formatDesiredDateRange(form.desiredDateFrom, form.desiredDateTo)
          : undefined,
        slot: showScheduling ? formatTimeSlots(form.timeSlots) : undefined,
        message: form.message.trim() || undefined,
        assignToSelf: form.assignmentMode === "assign_self",
        assignedStaffId:
          form.assignmentMode === "assign_staff"
            ? (form.assignedStaffId as Id<"staff">)
            : undefined,
        supplierId: form.supplierId
          ? (form.supplierId as Id<"suppliers">)
          : undefined,
        conversationId: conversationId
          ? (conversationId as Id<"conversations">)
          : undefined,
      });

      toast.success(`Commande ${result.ref} créée.`);
      router.push(`/admin/orders/${result.orderId}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de créer la commande."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <PageHeader
        title="Nouvelle commande"
        description="Créer une commande manuelle (site, WhatsApp, appel…)."
        actions={
          <Button variant="outline" asChild>
            <Link href="/admin/orders">Annuler</Link>
          </Button>
        }
      />

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <Card className="p-6">
          <SectionTitle
            title="Source de la demande"
            description="Comment cette demande nous est-elle parvenue ?"
          />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SOURCES.map((source) => (
              <button
                key={source}
                type="button"
                onClick={() => patch({ source })}
                className={cn(
                  "rounded-lg border p-3 text-left text-sm transition-colors",
                  form.source === source
                    ? "border-brand bg-brand-soft text-brand-deep"
                    : "border-border hover:bg-muted"
                )}
              >
                {source}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle title="Client" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom complet *">
              <Input
                value={form.client}
                onChange={(e) => patch({ client: e.target.value })}
                placeholder="Mohamed El Amrani"
              />
            </Field>
            <Field label="Téléphone *">
              <Input
                value={form.phone}
                onChange={(e) => patch({ phone: e.target.value })}
                placeholder="+212 6 ..."
                inputMode="tel"
                autoComplete="tel"
              />
            </Field>
            {phoneDigits.length >= 9 ? (
              <div className="sm:col-span-2">
                {phoneLookup === undefined ? (
                  <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Vérification du numéro…
                  </div>
                ) : phoneLookup === null ? (
                  <div className="rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5 text-sm text-muted-foreground">
                    Nouveau numéro — aucun client trouvé avec ce téléphone.
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-orange-300/80 bg-orange-50/70">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-orange-200/80 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-2 text-sm font-semibold text-orange-950">
                          <span className="grid size-5 place-items-center rounded-full bg-orange-500 text-white">
                            <Undo2 className="size-3 stroke-[2.5]" />
                          </span>
                          Client déjà connu
                        </p>
                        <p className="mt-1 text-sm text-orange-950/90">
                          <span className="font-medium">{phoneLookup.customer.name}</span>
                          {" · "}
                          {phoneLookup.customer.phone}
                          {phoneLookup.customer.city
                            ? ` · ${phoneLookup.customer.city}`
                            : ""}
                          {phoneLookup.customer.district
                            ? ` (${phoneLookup.customer.district})`
                            : ""}
                        </p>
                        <p className="mt-0.5 text-xs text-orange-900/70">
                          {phoneLookup.orders.length} commande
                          {phoneLookup.orders.length > 1 ? "s" : ""} · dernière :{" "}
                          {phoneLookup.customer.lastOrderLabel}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="border-orange-300 bg-white text-orange-950 hover:bg-orange-100"
                          onClick={() =>
                            patch({
                              client: phoneLookup.customer.name,
                              phone: phoneLookup.customer.phone,
                              whatsapp:
                                phoneLookup.customer.whatsapp ||
                                phoneLookup.customer.phone,
                              email: phoneLookup.customer.email ?? form.email,
                              city: phoneLookup.customer.city || form.city,
                              district:
                                phoneLookup.customer.district ?? form.district,
                              address:
                                phoneLookup.customer.address ?? form.address,
                            })
                          }
                        >
                          <UserRoundSearch className="size-3.5" />
                          Remplir le formulaire
                        </Button>
                        <Button type="button" size="sm" variant="ghost" asChild>
                          <Link
                            href={`/admin/customers/${phoneLookup.customer._id}`}
                          >
                            Fiche client
                          </Link>
                        </Button>
                      </div>
                    </div>
                    {phoneLookup.orders.length > 0 ? (
                      <ul className="max-h-56 space-y-1.5 overflow-y-auto p-2.5">
                        {phoneLookup.orders.map((order) => (
                          <li key={order._id}>
                            <Link
                              href={`/admin/orders/${order._id}`}
                              className="flex items-start justify-between gap-3 rounded-lg border border-orange-200/60 bg-white/80 px-2.5 py-2 transition-colors hover:border-orange-400 hover:bg-white"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-xs font-semibold text-foreground">
                                  {order.ref}
                                </p>
                                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                                  {order.item || order.type}
                                </p>
                                <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                                  {order.createdAtLabel}
                                  {order.source ? ` · ${order.source}` : ""}
                                </p>
                              </div>
                              <StatusBadge
                                status={order.status as OrderStatus}
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
            <Field label="WhatsApp">
              <Input
                value={form.whatsapp}
                onChange={(e) => patch({ whatsapp: e.target.value })}
                placeholder="Laisser vide = même que téléphone"
              />
            </Field>
            <Field label="Email (optionnel)">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => patch({ email: e.target.value })}
                placeholder="exemple@email.com"
              />
            </Field>
            <Field label="Ville *">
              <Select value={form.city} onValueChange={(value) => patch({ city: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((city) => (
                    <SelectItem key={city.value} value={city.value}>
                      {city.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Quartier">
              <Input
                value={form.district}
                onChange={(e) => patch({ district: e.target.value })}
                placeholder="Hay Mohammadi"
              />
            </Field>
            <div className="sm:col-span-2">
              <Label className="mb-1.5 block">Adresse complète</Label>
              <Textarea
                value={form.address}
                onChange={(e) => patch({ address: e.target.value })}
                placeholder="Rue, immeuble, étage, point de repère…"
                rows={2}
              />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle title="Demande" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type de demande *">
              <Select
                value={form.requestKind}
                onValueChange={(value) =>
                  handleRequestKindChange(value as OrderRequestKind)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORDER_REQUEST_KIND_OPTIONS.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      disabled={isOrderRequestKindDisabled(
                        option.value,
                        ADMIN_REQUEST_OPTIONS
                      )}
                    >
                      {getOrderRequestKindOptionLabel(
                        option.label,
                        option.value,
                        ADMIN_REQUEST_OPTIONS
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {isOrderRequestKindDisabled(form.requestKind, ADMIN_REQUEST_OPTIONS) ? (
              <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {ORDER_REQUEST_KIND_LABEL[form.requestKind]} — bientôt disponible.
              </div>
            ) : showItemField ? (
              <div className="sm:col-span-2">
                <Field label={`${orderRequestItemLabel(form.requestKind)} *`}>
                  <SuggestableItemField
                    value={form.item}
                    onChange={(item) => patch({ item })}
                    options={itemChoices}
                    placeholder={
                      form.requestKind === "service"
                        ? "Rechercher ou saisir un service"
                        : "Rechercher ou saisir un matériel"
                    }
                    tone="light"
                    inputClassName="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </Field>
              </div>
            ) : null}

            {showScheduling ? (
              <>
                <div className="sm:col-span-2">
                  <Label className="mb-1.5 block">
                    Période souhaitée
                    {isServiceRequest ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        (optionnel)
                      </span>
                    ) : null}
                  </Label>
                  {isServiceRequest ? (
                    <p className="mb-2 text-xs text-muted-foreground">
                      Le prestataire peut convenir la date avec le client s&apos;elle
                      n&apos;est pas connue.
                    </p>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="mb-1.5 block text-xs text-muted-foreground">
                        Du
                      </Label>
                      <FrenchDatePicker
                        value={form.desiredDateFrom}
                        onChange={(value) => patch({ desiredDateFrom: value })}
                        placeholder="Date de début"
                      />
                    </div>
                    <div>
                      <Label className="mb-1.5 block text-xs text-muted-foreground">
                        Au
                      </Label>
                      <FrenchDatePicker
                        value={form.desiredDateTo}
                        min={form.desiredDateFrom || undefined}
                        onChange={(value) => patch({ desiredDateTo: value })}
                        placeholder="Date de fin"
                      />
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-3">
                  <Label className="block">
                    Créneau horaire
                    {isServiceRequest ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        (optionnel)
                      </span>
                    ) : null}
                  </Label>
                  {form.timeSlots.map((slot, index) => (
                    <div
                      key={`time-slot-${index}`}
                      className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={slot.allDay ? "default" : "outline"}
                          className="rounded-lg"
                          onClick={() =>
                            updateTimeSlot(index, {
                              allDay: true,
                              from: "",
                              to: "",
                            })
                          }
                        >
                          24/24
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={!slot.allDay ? "default" : "outline"}
                          className="rounded-lg"
                          onClick={() =>
                            updateTimeSlot(index, { allDay: false })
                          }
                        >
                          Horaire précis
                        </Button>
                        {form.timeSlots.length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="ml-auto shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => removeTimeSlot(index)}
                            aria-label={`Supprimer le créneau ${index + 1}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        ) : null}
                      </div>
                      {slot.allDay ? (
                        <p className="text-sm text-muted-foreground">
                          Disponibilité toute la journée (24/24).
                        </p>
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="flex flex-1 items-center gap-3">
                            <span className="w-8 shrink-0 text-sm text-muted-foreground">
                              De
                            </span>
                            <FrenchTimePicker
                              value={slot.from}
                              onChange={(value) =>
                                updateTimeSlot(index, {
                                  from: value,
                                  allDay: false,
                                })
                              }
                              className="flex-1"
                            />
                          </div>
                          <div className="flex flex-1 items-center gap-3">
                            <span className="w-8 shrink-0 text-sm text-muted-foreground">
                              à
                            </span>
                            <FrenchTimePicker
                              value={slot.to}
                              min={slot.from || undefined}
                              onChange={(value) =>
                                updateTimeSlot(index, {
                                  to: value,
                                  allDay: false,
                                })
                              }
                              className="flex-1"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    onClick={addTimeSlot}
                  >
                    <Plus className="size-4" />
                    Ajouter un créneau
                  </Button>
                </div>
              </>
            ) : null}

            <div className="sm:col-span-2">
              <Label className="mb-1.5 block">Message du client</Label>
              <Textarea
                value={form.message}
                onChange={(e) => patch({ message: e.target.value })}
                rows={3}
                placeholder="Contexte, précisions, contraintes…"
              />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle
            title="Affectation"
            description="Qui prend en charge cette demande ?"
          />
          <div className="space-y-2">
            {[
              {
                value: "create_only" as const,
                label: "Créer seulement (sans affectation)",
                hint: "Statut : Nouvelle demande",
              },
              {
                value: "assign_self" as const,
                label: `M'affecter (${staff?.name ?? "moi"})`,
                hint: "Statut : Nouvelle demande",
              },
              {
                value: "assign_staff" as const,
                label: "Affecter un autre assistant",
                hint: "Statut : Nouvelle demande",
              },
            ].map((opt) => (
              <label
                key={opt.value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted"
              >
                <input
                  type="radio"
                  name="assignment"
                  className="mt-1 accent-brand"
                  checked={form.assignmentMode === opt.value}
                  onChange={() => patch({ assignmentMode: opt.value })}
                />
                <span>
                  <span className="block text-sm font-medium">{opt.label}</span>
                  <span className="text-xs text-muted-foreground">{opt.hint}</span>
                </span>
              </label>
            ))}
          </div>

          {form.assignmentMode === "assign_staff" ? (
            <div className="mt-4">
              <Label className="mb-1.5 block">Assistant *</Label>
              <Select
                value={form.assignedStaffId || undefined}
                onValueChange={(value) => patch({ assignedStaffId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choisir un assistant" />
                </SelectTrigger>
                <SelectContent>
                  {assignableStaff.map((member) => (
                    <SelectItem key={member._id} value={member._id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <p className="mt-4 text-xs text-muted-foreground">
            Optionnel : envoyez directement au fournisseur lors de la création.
          </p>
          <div className="mt-4">
            <Label className="mb-1.5 block">Fournisseur (optionnel)</Label>
            <Select
              value={form.supplierId || "none"}
              onValueChange={(value) =>
                patch({ supplierId: value === "none" ? "" : value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Affecter plus tard" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Affecter plus tard</SelectItem>
                {(suppliers ?? []).map((row) => (
                  <SelectItem key={row._id} value={row._id}>
                    {row.name} · {row.city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" asChild>
            <Link href="/admin/orders">Annuler</Link>
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Création…
              </>
            ) : (
              "Créer la commande"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <h3 className="text-base font-semibold">{title}</h3>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label className="mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}
