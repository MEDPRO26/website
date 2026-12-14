import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {ConvexProvider, ConvexReactClient} from "convex/react";
import {SupplierQuoteForm} from "../components/crm/supplier-quote-form.tsx";

function render(frequency, quantity, extras = {}) {
  const client = new ConvexReactClient("https://test.convex.cloud");
  const quote={basePrice:500*quantity,rentalUnitPrice:500,rentalBillingQuantity:quantity,
    commissionAmount:50,commissionFrequency:frequency,commissionDailyDays:frequency === "daily" ? quantity : undefined,
    deliveryFee:0,installFee:0,otherFee:0,status:"draft",...extras};
  const html=renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(SupplierQuoteForm,{
    orderId:"fixture",orderType:"Location matériel médical",orderDuration:"15 jours",existingQuote:quote,variant:"sidebar",
  })));
  void client.close();
  return html.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
}

test("daily supplier form displays matching rate, subtotal, fee, client total and supplier share", () => {
  const text=render("daily",15);
  assert.match(text,/Prix fournisseur par jour/);
  assert.match(text,/500 DH \/ jour × 15 jours = 7 500 MAD/);
  assert.match(text,/Sous-total location 7 500 MAD/);
  assert.match(text,/Honoraire S2MBO \(15 jours\) 750 MAD/);
  assert.match(text,/Votre part 6 750 MAD/);
  assert.match(text,/Total TTC \(client\) 7 500 MAD/);
  assert.doesNotMatch(text,/dépasse le montant client/);
});

test("daily supplier form adds delivery and installation only once", () => {
  const text=render("daily",15,{deliveryFee:100,installFee:50});
  assert.match(text,/Sous-total location 7 500 MAD/);
  assert.match(text,/Votre part 6 900 MAD/);
  assert.match(text,/Total TTC \(client\) 7 650 MAD/);
});

test("saved monthly quote displays monthly rates and the complete agreed period totals", () => {
  const text=render("monthly",2,{status:"submitted"});
  assert.match(text,/Prix fournisseur par mois/);
  assert.match(text,/500 DH \/ mois × 2 mois = 1 000 MAD/);
  assert.match(text,/Sous-total location 1 000 MAD/);
  assert.match(text,/Honoraire mensuel S2MBO 50 DH \/ mois/);
  assert.match(text,/Honoraires sur la période \(2 mois\) 100 MAD/);
  assert.match(text,/Votre part 900 MAD/);
  assert.match(text,/Total TTC \(client\) 1 000 MAD/);
});


function renderCare(mode, frequency, qty, rate, fee, extra={}, orderProps={}) {
  const client=new ConvexReactClient("https://test.convex.cloud");
  const quote={basePrice:rate*qty,unitPrice:rate,quantity:qty,pricingMode:mode,commissionAmount:fee,commissionFrequency:frequency,
    commissionDailyDays:frequency === "daily" ? 15 : undefined,commissionMonthlyPeriods:frequency === "monthly" ? 1 : undefined,
    deliveryFee:0,installFee:0,otherFee:0,status:"draft",serviceInclusions:"Aide et accompagnement",...extra};
  const html=renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(SupplierQuoteForm,{
    orderId:"fixture",orderType:"Aide à domicile",orderDuration:"15 jours",orderDesiredDate:"01/12/2026 — 15/12/2026",orderSlot:"08:00 — 16:00",existingQuote:quote,variant:"sidebar",...orderProps,
  })));
  void client.close();return html.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
}

test("prestataire daily form displays consistent tariff, fee, customer total and provider share", () => {
  const text=renderCare("day","daily",15,150.5,10);
  assert.match(text,/Tarif \/ jour/);assert.match(text,/Honoraire journalier S2MBO/);
  assert.match(text,/Total TTC \(client\) 2 257,5 MAD/);assert.match(text,/Votre part 2 107,5 MAD/);
  assert.match(text,/150 MAD à S2MBO pour cette prestation/);
});

test("prestataire monthly form includes all planned monthly fees and retains hourly and flat choices", () => {
  const text=renderCare("month","monthly",3,3000,200,{commissionMonthlyPeriods:3},{orderDuration:"90 jours",orderDesiredDate:"01/12/2026 — 28/02/2027"});
  assert.match(text,/Au mois/);assert.match(text,/À l&#x27;heure|À l'heure/);assert.match(text,/Forfait/);
  assert.match(text,/Tarif \/ mois/);assert.match(text,/Nombre de mois/);
  assert.match(text,/Honoraires sur la période \(3 mois\) 600 MAD/);
  assert.match(text,/Votre part 8 400 MAD/);assert.match(text,/Total TTC \(client\) 9 000 MAD/);
});

test("legacy service quotes retain their original monthly fee meaning", () => {
  const text=renderCare("day",undefined,15,150,200,{commissionFrequency:undefined,commissionMonthlyPeriods:undefined,status:"submitted"});
  assert.match(text,/Honoraire mensuel S2MBO/);assert.match(text,/Votre part après la première commission 2 050 MAD/);
});

test("reopened prestataire quote recalculates quantities from the current confirmed period", () => {
  const text=renderCare("month","monthly",3,3000,200,{commissionMonthlyPeriods:3,status:"rejected"});
  assert.match(text,/3000 MAD au mois × 1 mois = 3 000 MAD/);
  assert.match(text,/Honoraires sur la période \(1 mois\) 200 MAD/);
  assert.match(text,/Votre part 2 800 MAD/);
});

test("declined legacy rental amounts are not reinterpreted as new daily rates", () => {
  const text=render("daily",15,{status:"rejected",rentalUnitPrice:undefined,commissionFrequency:undefined});
  assert.match(text,/Prix fournisseur par jour/);
  assert.match(text,/Sous-total location 0 MAD/);
  assert.match(text,/Honoraire S2MBO \(15 jours\) 0 MAD/);
  assert.doesNotMatch(text,/7 500 MAD|750 MAD/);
});


test("prestataire hourly form displays hours, hourly fee, total and provider share", () => {
  const text=renderCare("hour","hourly",120,80,10,{commissionHourlyHours:120});
  assert.match(text,/Tarif \/ heure/);assert.match(text,/Nombre d&#x27;heures|Nombre d'heures/);
  assert.match(text,/Honoraire horaire S2MBO/);assert.match(text,/DH \/ heure/);
  assert.match(text,/10 DH \/ heure × 120 heures, soit 1 200 MAD/);
  assert.match(text,/Votre part 8 400 MAD/);assert.match(text,/Total TTC \(client\) 9 600 MAD/);
  assert.doesNotMatch(text,/chaque mois|après la première commission/);
});


test("forfait form shows one total fee without a recurring monthly charge", () => {
  const text=renderCare("flat","flat",1,5000,200,{}, {orderDuration:"90 jours",orderDesiredDate:"01/12/2026 — 28/02/2027"});
  assert.match(text,/Montant forfaitaire/);assert.match(text,/Honoraire forfaitaire S2MBO/);
  assert.match(text,/une seule fois pour cette prestation, sans renouvellement/);
  assert.match(text,/Votre part 4 800 MAD/);assert.match(text,/Total TTC \(client\) 5 000 MAD/);
  assert.doesNotMatch(text,/chaque mois|DH \/ mois|Honoraires sur la période/);
});


import {SupplierOrderSchedulingEditor} from "../components/crm/supplier-order-scheduling-editor.tsx";

test("rental scheduling editor exposes an explicit date/time edit button, including after a submitted quote", () => {
  const client=new ConvexReactClient("https://test.convex.cloud");
  const html=renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(SupplierOrderSchedulingEditor,{
    orderId:"fixture",isRental:true,desiredDate:"01/12/2026 — 16/12/2026",slot:"À confirmer avec le client",
  })));
  assert.match(html,/Modifier les dates et horaires/);
  assert.doesNotMatch(html,/Enregistrer les modifications/);
  const hidden=renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(SupplierOrderSchedulingEditor,{
    orderId:"fixture",isRental:true,readOnly:true,
  })));
  assert.equal(hidden,"");
  void client.close();
});


import {MonthlyOrderCommissions} from "../components/crm/monthly-order-commissions.tsx";
import {SupplierQuoteCorrectionForm} from "../components/crm/supplier-quote-correction-dialog.tsx";

test("monthly admin rows distinguish a known monthly client rate from the full quote and legacy totals",()=>{
  const client=new ConvexReactClient("https://test.convex.cloud");
  const row={quoteId:"quote",orderId:"order",orderRef:"S2M-TEST",supplierName:"Test",orderType:"Location matériel médical",finalPrice:3150,clientMonthlyPrice:1500,
    commissionAmount:200,amountForMonth:200,startDate:"2026-12-01",endDate:"2027-02-01",inferredStart:false,periodDate:"2026-12-01",state:"due",paidAt:null,commissionPaymentLabel:"—",hasReceipt:false};
  function monthlyText(item) {
    return renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(MonthlyOrderCommissions,{data:{month:"2026-12",monthly:{inferredStartCount:0},monthlyRows:[item]},canManage:false,onChanged:()=>{}}))).replace(/<[^>]*>/g," ").replace(/\s+/g," ");
  }
  const modern=monthlyText(row);assert.match(modern,/Prix client/);assert.match(modern,/1 500 MAD \/ mois/);assert.match(modern,/Total devis : 3 150 MAD/);
  const legacy=monthlyText({...row,clientMonthlyPrice:null,finalPrice:7400});assert.match(legacy,/7 400 MAD Total devis/);assert.doesNotMatch(legacy,/7 400 MAD \/ mois/);
  void client.close();
});

test("correction form previews daily customer totals and commission using the confirmed quantities",()=>{
  const client=new ConvexReactClient("https://test.convex.cloud");
  const data={quoteId:"quote",orderRef:"S2M-TEST",price:450,priceQuantity:16,priceLabel:"Tarif client / jour",feeRate:45,feeQuantity:16,feeLabel:"Honoraire S2MBO / jour",
    deliveryFee:100,installFee:50,otherFee:0,feesEditable:true,revision:"revision",canEdit:true,blockedReason:null};
  const text=renderToStaticMarkup(React.createElement(ConvexProvider,{client},React.createElement(SupplierQuoteCorrectionForm,{data,onClose:()=>{},onSaved:()=>{}}))).replace(/<[^>]*>/g," ").replace(/\s+/g," ");
  assert.match(text,/Tarif client \/ jour/);assert.match(text,/Honoraire S2MBO \/ jour/);
  assert.match(text,/Total client : 7 350 MAD/);assert.match(text,/Honoraire S2MBO sur la période : 720 MAD/);assert.match(text,/Votre part : 6 630 MAD/);
  assert.match(text,/Motif de la correction/);assert.match(text,/Enregistrer la correction/);
  void client.close();
});
