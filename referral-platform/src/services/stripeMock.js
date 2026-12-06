/**
 * Mock Stripe integration for MVP demo.
 * Stores only stripe_* style IDs — no real payment processing.
 */

let idCounter = 1000;

function nextId(prefix) {
  idCounter += 1;
  return `${prefix}_mock_${idCounter}_${Date.now()}`;
}

export async function addPaymentMethod() {
  await delay(800);
  return {
    stripe_customer_id: nextId('cus'),
    stripe_payment_method_id: nextId('pm'),
    payment_method_status: 'active',
    payment_method_brand: 'visa',
    payment_method_last4: '4242',
    payment_method_exp: '12/28',
  };
}

export async function createCharge({ amount, referralFeeId, customerId, paymentMethodId }) {
  await delay(1200);
  const success = Math.random() > 0.05;
  return {
    stripe_payment_intent_id: nextId('pi'),
    status: success ? 'succeeded' : 'failed',
    amount,
    referral_fee_id: referralFeeId,
    paid_at: success ? new Date().toISOString() : null,
    failure_reason: success ? null : 'Card declined (mock)',
    stripe_customer_id: customerId,
    stripe_payment_method_id: paymentMethodId,
  };
}

export async function removePaymentMethod() {
  await delay(400);
  return {
    stripe_payment_method_id: null,
    payment_method_status: 'none',
    payment_method_brand: null,
    payment_method_last4: null,
    payment_method_exp: null,
  };
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
