export type CommissionEntry = {
  commissionAmount: number;
  commissionPaid: boolean;
  historicalRental: boolean;
};

/** Historical order commissions remain separate from recurring subscription fees. */
export function summarizeCommissions(rows: CommissionEntry[]) {
  return rows.reduce((summary, row) => {
    summary.totalCommission += row.commissionAmount;
    summary.quoteCount += 1;
    if (row.commissionPaid) summary.paidCommission += row.commissionAmount;
    else summary.unpaidCommission += row.commissionAmount;
    if (row.historicalRental) summary.historicalRentalCommission += row.commissionAmount;
    else summary.perOrderCommission += row.commissionAmount;
    return summary;
  }, {
    totalCommission: 0, paidCommission: 0, unpaidCommission: 0,
    quoteCount: 0, historicalRentalCommission: 0, perOrderCommission: 0,
  });
}

export function monthlyFeeState(amount: number | undefined, paidUntil: number | undefined, now: number) {
  if (!(amount && amount > 0)) return "unconfigured" as const;
  return paidUntil !== undefined && paidUntil >= now ? "paid" as const : "due" as const;
}

export function summarizeMonthlyFees(rows: { monthlyFeeMad?: number; monthlyFeePaidUntil?: number }[], now: number) {
  return rows.reduce((summary, row) => {
    const state = monthlyFeeState(row.monthlyFeeMad, row.monthlyFeePaidUntil, now);
    if (state === "unconfigured") summary.unconfiguredSupplierCount += 1;
    else {
      const amount = row.monthlyFeeMad!;
      summary.configuredSupplierCount += 1;
      summary.totalMonthlyFee += amount;
      if (state === "due") {
        summary.dueMonthlyFee += amount;
        summary.dueSupplierCount += 1;
      } else summary.coveredMonthlyFee += amount;
    }
    return summary;
  }, {
    totalMonthlyFee: 0, dueMonthlyFee: 0, coveredMonthlyFee: 0,
    configuredSupplierCount: 0, unconfiguredSupplierCount: 0, dueSupplierCount: 0,
  });
}
