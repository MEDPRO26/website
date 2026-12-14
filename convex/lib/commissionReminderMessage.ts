import { homePathForPartnerKind, portalLoginUrl } from "../../lib/auth-routes";

export function commissionReminderLinks(kind: "materiel" | "soins", periodDate: string, origin: string) {
  const path = `${homePathForPartnerKind(kind)}/commissions?month=${periodDate.slice(0, 7)}`;
  return { path, loginUrl: portalLoginUrl(kind === "soins" ? "prestataire" : "supplier", path, origin) };
}

export function commissionReminderText(orderRef: string, periodDate: string, amount: number) {
  const date = periodDate.split("-").reverse().join("/");
  return {
    title: "Commission mensuelle à régler",
    description: `Commande ${orderRef} : ${amount.toFixed(2)} DH à régler à S2MBO pour l’échéance du ${date}. Consultez Honoraires pour déclarer votre règlement.`,
  };
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function commissionReminderEmail(args: { supplierName: string; orderRef: string; periodDate: string; amount: number; loginUrl: string }) {
  const text = commissionReminderText(args.orderRef, args.periodDate, args.amount);
  return {
    subject: `${text.title} — ${args.orderRef}`,
    html: `<!DOCTYPE html><html lang="fr"><body style="font-family:Arial,sans-serif;line-height:1.6;color:#474b56;max-width:560px;margin:auto;padding:24px">
<h1 style="color:#2890e0;font-size:22px">S2MBO — Honoraires</h1>
<p>Bonjour ${escapeHtml(args.supplierName)},</p><p>${escapeHtml(text.description)}</p>
<p><a href="${escapeHtml(args.loginUrl)}" style="display:inline-block;background:#32a0f3;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">Consulter mes honoraires</a></p>
<p>Ce rappel concerne uniquement cette échéance mensuelle. Aucun prélèvement automatique n’est effectué.</p>
</body></html>`,
  };
}
