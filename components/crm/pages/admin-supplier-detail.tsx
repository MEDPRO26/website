"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Tag, StatusBadge } from "@/components/dashboard/status-badge";
import { SupplierFormDialog } from "@/components/crm/supplier-form-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Copy,
  ArrowLeft,
  ShieldCheck,
  Phone,
  Mail,
  MessageCircle,
  MapPin,
  IdCard,
  ExternalLink,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdminSession } from "@/hooks/use-admin-session";
import { COMMISSION_PAYMENT_METHODS } from "@/lib/crm/commission-payment";
import { formatMad } from "@/lib/crm/pricing";
import { supplierIsAideSoignant } from "@/lib/supplier-activity-types";

type AdminSupplierDetailPageProps = {
  supplierId: string;
  partnerKind?: "materiel" | "soins";
};

export function AdminSupplierDetailPage({
  supplierId,
  partnerKind: partnerKindProp,
}: AdminSupplierDetailPageProps) {
  const { canQueryAdmin } = useAdminSession();
  const updateStatus = useMutation(api.suppliers.updateStatus);
  const resendInvite = useMutation(api.supplierInvitations.resendForSupplier);
  const createInviteLink = useMutation(api.supplierInvitations.createInviteLink);
  const data = useQuery(
    api.suppliers.get,
    canQueryAdmin ? { id: supplierId as Id<"suppliers"> } : "skip"
  );
  const latestInvite = useQuery(
    api.supplierInvitations.getLatestForSupplier,
    canQueryAdmin ? { supplierId: supplierId as Id<"suppliers"> } : "skip"
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resending, setResending] = useState(false);
  const [copyingLink, setCopyingLink] = useState(false);

  if (data === undefined) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Chargement…
      </div>
    );
  }

  if (data === null) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Fiche introuvable.
      </div>
    );
  }

  const s = data.supplier;
  const isSoins =
    partnerKindProp === "soins" ||
    s.partnerKind === "soins" ||
    (!s.partnerKind &&
      /soins|aide|garde|kiné|infirm|médecin|medecin|ambulance/i.test(s.type));
  const listHref = isSoins ? "/admin/prestataires" : "/admin/suppliers";
  const partnerKind = isSoins ? "soins" : "materiel";
  const entityLabel = isSoins ? "prestataire" : "fournisseur";
  const isAideSoignant = supplierIsAideSoignant(s);

  const handleStatusChange = async (status: "actif" | "suspendu" | "en_attente") => {
    try {
      await updateStatus({ id: s._id, status });
      toast.success("Statut mis à jour.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de changer le statut."
      );
    }
  };

  const handleResendInvite = async () => {
    setResending(true);
    try {
      await resendInvite({ supplierId: s._id });
      toast.success("Invitation renvoyée par email.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de renvoyer l'invitation."
      );
    } finally {
      setResending(false);
    }
  };

  const handleCopyInviteLink = async () => {
    setCopyingLink(true);
    try {
      const { inviteUrl } = await createInviteLink({ supplierId: s._id });
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Lien d'invitation copié.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible de générer le lien."
      );
    } finally {
      setCopyingLink(false);
    }
  };

  const inviteLabel =
    latestInvite?.status === "accepted"
      ? "Compte activé"
      : latestInvite?.status === "pending"
        ? "Invitation en attente"
        : latestInvite?.status === "expired"
          ? "Invitation expirée"
          : "Aucune invitation";

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="-ml-2 mb-2">
        <Link href={listHref}>
          <ArrowLeft className="size-4" /> Retour
        </Link>
      </Button>

      <PageHeader
        title={s.name}
        description={`${s.type} · ${s.city}`}
        actions={
          <>
            <Select
              value={s.status}
              onValueChange={(value) =>
                void handleStatusChange(value as "actif" | "suspendu" | "en_attente")
              }
            >
              <SelectTrigger className="h-9 w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="actif">Actif</SelectItem>
                <SelectItem value="en_attente">En attente</SelectItem>
                <SelectItem value="suspendu">Suspendu</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              Modifier
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <div className="grid size-14 place-items-center rounded-xl bg-brand-soft text-base font-bold text-brand-deep">
                {s.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.name}</p>
                {s.verified ? (
                  <p className="flex items-center gap-1 text-xs text-success">
                    <ShieldCheck className="size-3.5" /> Compte vérifié
                  </p>
                ) : (
                  <Tag tone="warning">Non vérifié</Tag>
                )}
              </div>
            </div>
            <Separator className="my-4" />
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 text-muted-foreground" /> {s.phone}
              </p>
              <p className="flex items-center gap-2">
                <MessageCircle className="size-3.5 text-muted-foreground" />{" "}
                {s.whatsapp ?? s.phone}
              </p>
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 text-muted-foreground" /> {s.email ?? "—"}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 text-muted-foreground" />{" "}
                {s.zones.join(", ")}
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Performance</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-semibold">{data.ordersCount}</p>
                <p className="text-[11px] text-muted-foreground">Commandes</p>
              </div>
              <div>
                <p className="text-lg font-semibold">{s.responseAvg ?? "—"}</p>
                <p className="text-[11px] text-muted-foreground">Réponse</p>
              </div>
              <div>
                <p className="text-lg font-semibold">
                  {isSoins
                    ? "MAD"
                    : s.monthlyFeeMad
                      ? `${s.monthlyFeeMad}`
                      : "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {isSoins ? "Commission / devis" : "Abonnement / mois"}
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold">
              Accès {entityLabel}
            </h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Profil complété</span>
                <Tag tone={s.profileComplete === false ? "warning" : "success"}>
                  {s.profileComplete === false ? "En attente" : "Complet"}
                </Tag>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Statut invitation</span>
                <Tag
                  tone={
                    latestInvite?.status === "accepted"
                      ? "success"
                      : latestInvite?.status === "pending"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {inviteLabel}
                </Tag>
              </div>
              {latestInvite?.email ? (
                <p className="text-xs text-muted-foreground">
                  Email invité : {latestInvite.email}
                </p>
              ) : null}
              {s.email ? (
                <div className="flex flex-col gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={resending}
                    onClick={() => void handleResendInvite()}
                  >
                    {resending ? "Envoi…" : "Renvoyer l'invitation"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={copyingLink}
                    onClick={() => void handleCopyInviteLink()}
                  >
                    <Copy className="size-4" />
                    {copyingLink ? "Génération…" : "Copier le lien d'invitation"}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Ajoutez un email pour inviter le {entityLabel}.
                </p>
              )}
            </div>
          </Card>

          {isSoins ? (
            <Card className="p-5">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <IdCard className="size-4 text-brand" />
                Documents professionnels
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">CIN</span>
                  {data.cinUrl ? (
                    <a
                      href={data.cinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                    >
                      Voir <ExternalLink className="size-3.5" />
                    </a>
                  ) : (
                    <Tag tone="warning">Manquant</Tag>
                  )}
                </div>
                {s.cinNumber ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">N° CIN</span>
                    <span className="font-medium tabular-nums">{s.cinNumber}</span>
                  </div>
                ) : isAideSoignant ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">N° CIN</span>
                    <Tag tone="warning">Manquant</Tag>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    Diplôme / certificat
                  </span>
                  {data.diplomaUrl ? (
                    <a
                      href={data.diplomaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                    >
                      Voir <ExternalLink className="size-3.5" />
                    </a>
                  ) : (
                    <Tag tone="warning">Manquant</Tag>
                  )}
                </div>
                {isAideSoignant ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Contrat signé</span>
                    {data.contractUrl ? (
                      <a
                        href={data.contractUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                      >
                        Voir <ExternalLink className="size-3.5" />
                      </a>
                    ) : (
                      <Tag tone="warning">Manquant</Tag>
                    )}
                  </div>
                ) : null}
                {data.cinUrl ||
                data.diplomaUrl ||
                (isAideSoignant && data.contractUrl) ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {data.cinUrl ? (
                      <a
                        href={data.cinUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/20"
                      >
                        {data.cinContentType?.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={data.cinUrl}
                            alt="CIN"
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex flex-col items-center gap-1 text-brand">
                            <FileText className="size-6" />
                            <span className="text-[11px] font-semibold">
                              {data.cinContentType === "application/pdf"
                                ? "PDF"
                                : "Document"}
                            </span>
                          </span>
                        )}
                      </a>
                    ) : null}
                    {data.diplomaUrl ? (
                      <a
                        href={data.diplomaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/20"
                      >
                        {data.diplomaContentType?.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={data.diplomaUrl}
                            alt="Diplôme"
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex flex-col items-center gap-1 text-brand">
                            <FileText className="size-6" />
                            <span className="text-[11px] font-semibold">
                              {data.diplomaContentType === "application/pdf"
                                ? "PDF"
                                : "Document"}
                            </span>
                          </span>
                        )}
                      </a>
                    ) : null}
                    {isAideSoignant && data.contractUrl ? (
                      <a
                        href={data.contractUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/20"
                      >
                        {data.contractContentType?.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={data.contractUrl}
                            alt="Contrat signé"
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex flex-col items-center gap-1 text-brand">
                            <FileText className="size-6" />
                            <span className="text-[11px] font-semibold">
                              {data.contractContentType === "application/pdf"
                                ? "PDF"
                                : "Document"}
                            </span>
                          </span>
                        )}
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}

          {s.notes ? (
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Notes internes</h3>
              <p className="text-sm text-muted-foreground">{s.notes}</p>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Matériels & services proposés</h3>
            <div className="flex flex-wrap gap-1.5">
              {s.items.map((item) => (
                <Tag key={item} tone="info">
                  {item}
                </Tag>
              ))}
              {s.services.map((service) => (
                <Tag key={service} tone="brand">
                  {service}
                </Tag>
              ))}
              {s.items.length === 0 && s.services.length === 0 ? (
                <p className="text-sm text-muted-foreground">Non renseigné.</p>
              ) : null}
            </div>
          </Card>

          {isSoins ? (
            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold">Commission S2MBO</h3>
              <div className="rounded-lg border border-border p-4 text-sm">
                <p className="text-muted-foreground">
                  Le prestataire déclare la commission (MAD) à chaque devis. Le
                  client paie le prix des prestations ; la commission est réglée
                  séparément.
                </p>
              </div>
            </Card>
          ) : (
            <SupplierMonthlyFeeCard supplierId={s._id} />
          )}

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Historique commandes ({data.orders.length})
              </h3>
              <Button size="sm" variant="outline" asChild>
                <Link href="/admin/orders">Toutes les commandes</Link>
              </Button>
            </div>
            {data.orders.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucune commande affectée à ce {entityLabel} pour le moment.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 font-medium">Réf.</th>
                      <th className="py-2 font-medium">Client</th>
                      <th className="py-2 font-medium">Statut</th>
                      <th className="py-2 text-right font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((order) => (
                      <tr key={order._id} className="border-b border-border last:border-0">
                        <td className="py-2.5 font-mono text-xs">
                          <Link
                            href={`/admin/orders/${order._id}`}
                            className="text-brand hover:underline"
                          >
                            {order.ref}
                          </Link>
                        </td>
                        <td className="py-2.5">{order.customerName}</td>
                        <td className="py-2.5">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="py-2.5 text-right text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      <SupplierFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        supplier={s}
        partnerKind={partnerKind}
      />
    </div>
  );
}

function SupplierMonthlyFeeCard({
  supplierId,
}: {
  supplierId: Id<"suppliers">;
}) {
  const { canQueryAdmin } = useAdminSession();
  const supplier = useQuery(
    api.suppliers.get,
    canQueryAdmin ? { id: supplierId } : "skip"
  );
  const payments = useQuery(
    api.suppliers.listMonthlyFeePayments,
    canQueryAdmin ? { supplierId } : "skip"
  );
  const setMonthlyFee = useMutation(api.suppliers.setMonthlyFee);
  const recordPayment = useMutation(api.suppliers.recordMonthlyFeePayment);

  const [feeInput, setFeeInput] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof COMMISSION_PAYMENT_METHODS)[number]["value"]>(
      "virement_bancaire"
    );
  const [savingFee, setSavingFee] = useState(false);
  const [recording, setRecording] = useState(false);

  const s = supplier?.supplier;

  useEffect(() => {
    if (s) {
      setFeeInput(s.monthlyFeeMad != null ? String(s.monthlyFeeMad) : "");
    }
  }, [s?._id, s?.monthlyFeeMad]);

  if (!s) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted-foreground">Chargement…</p>
      </Card>
    );
  }

  const paidUntil = s.monthlyFeePaidUntil ?? null;
  const isPaid = paidUntil != null && paidUntil >= Date.now();

  const handleSaveFee = async () => {
    const amount = Number(feeInput);
    if (Number.isNaN(amount) || amount < 0) {
      toast.error("Indiquez un montant mensuel valide.");
      return;
    }
    setSavingFee(true);
    try {
      await setMonthlyFee({ id: supplierId, monthlyFeeMad: amount });
      toast.success("Abonnement mensuel mis à jour.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible d'enregistrer."
      );
    } finally {
      setSavingFee(false);
    }
  };

  const handleRecordPayment = async () => {
    setRecording(true);
    try {
      await recordPayment({
        supplierId,
        paymentMethod,
      });
      toast.success("Paiement mensuel enregistré.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Impossible d'enregistrer le paiement."
      );
    } finally {
      setRecording(false);
    }
  };

  return (
    <Card className="p-5">
      <h3 className="mb-3 text-sm font-semibold">Abonnement mensuel S2MBO</h3>
      <p className="mb-4 text-sm text-muted-foreground">
        Location matériel — le fournisseur reverse un forfait mensuel à S2MBO
        (pas de commission par commande).
      </p>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[140px] flex-1">
          <Label className="text-xs">Montant mensuel (MAD)</Label>
          <Input
            type="number"
            min={0}
            className="mt-1.5"
            value={feeInput}
            onChange={(e) => setFeeInput(e.target.value)}
            placeholder="Ex. 500"
          />
        </div>
        <Button
          size="sm"
          disabled={savingFee}
          onClick={() => void handleSaveFee()}
        >
          {savingFee ? <Loader2 className="size-4 animate-spin" /> : null}
          Enregistrer
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Statut :</span>
        {!s.monthlyFeeMad ? (
          <Tag tone="neutral">Non configuré</Tag>
        ) : isPaid ? (
          <Tag tone="success">
            À jour jusqu&apos;au{" "}
            {new Date(paidUntil!).toLocaleDateString("fr-FR")}
          </Tag>
        ) : (
          <Tag tone="warning">Échu / à encaisser</Tag>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border p-3">
        <div className="min-w-[180px] flex-1">
          <Label className="text-xs">Enregistrer un paiement</Label>
          <Select
            value={paymentMethod}
            onValueChange={(value) =>
              setPaymentMethod(
                value as (typeof COMMISSION_PAYMENT_METHODS)[number]["value"]
              )
            }
          >
            <SelectTrigger className="mt-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMMISSION_PAYMENT_METHODS.map((method) => (
                <SelectItem key={method.value} value={method.value}>
                  {method.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={recording || !(s.monthlyFeeMad && s.monthlyFeeMad > 0)}
          onClick={() => void handleRecordPayment()}
        >
          {recording ? <Loader2 className="size-4 animate-spin" /> : null}
          Marquer payé (+30 j)
        </Button>
      </div>

      {payments && payments.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">Période</th>
                <th className="py-2 text-right font-medium">Montant</th>
                <th className="py-2 font-medium">Payé le</th>
              </tr>
            </thead>
            <tbody>
              {payments.slice(0, 8).map((payment) => (
                <tr
                  key={payment._id}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-2 text-xs text-muted-foreground">
                    {new Date(payment.periodStart).toLocaleDateString("fr-FR")} →{" "}
                    {new Date(payment.periodEnd).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="py-2 text-right font-medium">
                    {formatMad(payment.amount)}
                  </td>
                  <td className="py-2 text-xs text-muted-foreground">
                    {new Date(payment.paidAt).toLocaleDateString("fr-FR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Aucun paiement enregistré.
        </p>
      )}
    </Card>
  );
}
