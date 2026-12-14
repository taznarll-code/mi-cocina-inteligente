// Isolated sandbox model only. Never grants commercial access or calls Stripe.
export function evaluateSubscription(s, now) {
  const validTime=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
  if(!validTime(now)||!s||s.environment!=="test"||s.verified!==true||s.revoked===true)return false;
  if(!["active","canceled_at_period_end","past_due"].includes(s.status))return false;
  if(!validTime(s.paidFrom)||!validTime(s.paidUntil))return false;
  const start=Date.parse(s.paidFrom),end=Date.parse(s.paidUntil),t=Date.parse(now);
  return start<end&&start<=t&&t<end;
}
