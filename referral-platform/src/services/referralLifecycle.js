/**
 * Referral lifecycle helpers — keep close → verification → charge consistent.
 */

/**
 * When a referral is marked closed, ensure a Transaction exists in the
 * admin verification queue (pending_verification). Idempotent.
 */
export async function markReferralClosed(dataApi, {
  referral,
  closedByAgentId,
  purchasePrice,
  notes = 'Marked closed by receiving agent — awaiting admin verification before charging the success fee.',
}) {
  const referralId = referral.id;
  const price =
    Number(purchasePrice) ||
    Number(referral.estimated_value) ||
    Number(referral.budget) ||
    0;
  const successFee = Number(referral.success_fee_amount) || 0;

  await dataApi.updateReferral(referralId, { status: 'closed' });

  let txn = await dataApi.getTransactionByReferral(referralId);
  const txnPayload = {
    referral_id: referralId,
    property_address:
      referral.address ||
      [referral.city, referral.state, referral.zip].filter(Boolean).join(', ') ||
      referral.find_query ||
      'Referral property',
    buyer_name: referral.client_name || '',
    seller_name: '',
    purchase_price: price,
    estimated_commission: price > 0 ? Math.round(price * 0.03) : 0,
    commission_percent: 3,
    referral_percent: 0,
    referral_fee: successFee,
    contract_date: new Date().toISOString().split('T')[0],
    closing_date: new Date().toISOString().split('T')[0],
    status: 'closed',
    verification_status: 'pending_verification',
    notes,
  };

  if (txn) {
    txn = await dataApi.updateTransaction(txn.id, txnPayload);
  } else {
    txn = await dataApi.createTransaction(txnPayload);
  }

  await dataApi.createEvent({
    referral_id: referralId,
    transaction_id: txn.id,
    event_type: 'status_change',
    from_status: referral.status,
    to_status: 'closed',
    note: 'Deal marked closed. Success fee queued for admin verification before charge.',
    created_by: closedByAgentId,
  });

  await dataApi.createNotification({
    user_id: 'user-demo-admin',
    type: 'verification_needed',
    title: 'Closing ready to verify',
    body: `${referral.referral_number || referralId} was marked closed. Verify & charge the fixed success fee.`,
    referral_id: referralId,
    read: false,
  });

  return txn;
}
