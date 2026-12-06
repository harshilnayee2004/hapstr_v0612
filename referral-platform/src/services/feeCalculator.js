/**
 * Referral fee calculator.
 * Uses agreed percent from ReferralFeeAgreement when available.
 */

export function calculateReferralFee({
  salePrice,
  commissionPercent = 3,
  actualCommission,
  referralPercent = 25,
  minimumFee = 500,
}) {
  const commission = actualCommission != null
    ? actualCommission
    : (salePrice || 0) * (commissionPercent / 100);

  let referralFee = commission * (referralPercent / 100);
  if (referralFee < minimumFee && commission > 0) {
    referralFee = minimumFee;
  }

  return {
    actual_commission: Math.round(commission * 100) / 100,
    referral_percent: referralPercent,
    referral_fee: Math.round(referralFee * 100) / 100,
    sale_price: salePrice,
  };
}

export function estimateReferralFee(estimatedValue, referralPercent = 25, commissionPercent = 3) {
  return calculateReferralFee({
    salePrice: estimatedValue,
    commissionPercent,
    referralPercent,
  }).referral_fee;
}
