// Pure validation only. Input must come from a trusted server-side Stripe retrieval,
// not an unverified webhook or a browser. This module never grants entitlements.
export function validateCheckout(session, order) {
 if (!order || order.environment !== 'test' || !Number.isSafeInteger(order.amount_minor) || order.amount_minor <= 0 || !/^[A-Z]{3}$/.test(order.currency) || typeof order.id !== 'string' || !order.id || typeof order.user_id !== 'string' || !order.user_id) return false;
 if (!session || session.livemode !== false || session.mode !== 'payment' || session.status !== 'complete' || session.payment_status !== 'paid') return false;
 if (session.client_reference_id !== order.id || session.metadata?.order_id !== order.id || session.metadata?.user_id !== order.user_id) return false;
 if (session.amount_total !== order.amount_minor || session.currency !== order.currency.toLowerCase()) return false;
 return typeof session.id === 'string' && /^cs_test_[a-zA-Z0-9]+$/.test(session.id) && typeof session.payment_intent === 'string' && /^pi_[a-zA-Z0-9]+$/.test(session.payment_intent);
}
