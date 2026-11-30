export const ORDER_TRANSITIONS = Object.freeze({
  placed: Object.freeze(['accepted']),
  accepted: Object.freeze(['preparing', 'ready']),
  preparing: Object.freeze(['ready']),
  ready: Object.freeze(['picked_up']),
  picked_up: Object.freeze(['delivered']),
  delivered: Object.freeze([]),
  cancelled: Object.freeze([]),
});

export function canChangeOrderStatus({ role, current, next, isBusinessOwner = false, isAssignedCourier = false }) {
  if (!ORDER_TRANSITIONS[current] || !ORDER_TRANSITIONS[current].includes(next)) return role === 'admin' && !['delivered', 'cancelled'].includes(current);
  if (role === 'admin') return true;
  if (role === 'restaurant') return isBusinessOwner && ['accepted', 'preparing', 'ready'].includes(next);
  if (role === 'courier') return isAssignedCourier && ['picked_up', 'delivered'].includes(next);
  return false;
}

export function canAccessTicket(user, ticket) {
  if (user.role === 'admin') return true;
  if (user.role === 'support') return ticket.assigned_to === user.id || ticket.assigned_to === null;
  return ticket.user_id === user.id;
}

export function courierPenaltyForCancellation({ actorRole, actorId, courierId, status, alreadyApplied, configuredAmount }) {
  if (actorRole !== 'courier' || !courierId || actorId !== courierId || status !== 'picked_up' || alreadyApplied) return 0;
  const rawAmount = configuredAmount == null || String(configuredAmount).trim() === '' ? '100000' : String(configuredAmount).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(rawAmount)) throw new RangeError('Invalid courier cancellation penalty');
  const [whole, fraction = ''] = rawAmount.split('.');
  const minor = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  if (minor > 99999999999999n) throw new RangeError('Invalid courier cancellation penalty');
  return `${minor / 100n}.${String(minor % 100n).padStart(2, '0')}`;
}

export function calculateOrderTotal(items) {
  let minor = 0n;
  for (const item of items) {
    const raw = String(item.unitPrice);
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new RangeError('Invalid item price');
    const [whole, fraction = ''] = raw.split('.');
    const cents = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw new RangeError('Invalid quantity');
    minor += cents * BigInt(item.quantity);
  }
  if (minor > 99999999999999n) throw new RangeError('Order total exceeds database precision');
  return `${minor / 100n}.${String(minor % 100n).padStart(2, '0')}`;
}

export function paymentAllowsOrderProcessing(paymentStatus) { return paymentStatus === 'paid'; }

export function moneyMinorUnits(value) {
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new RangeError('Invalid money amount');
  const [whole, fraction = ''] = raw.split('.');
  const minor = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  if (minor > 99999999999999n) throw new RangeError('Money amount exceeds database precision');
  return minor;
}

export function addMoney(left, right) {
  const minor = moneyMinorUnits(left) + moneyMinorUnits(right);
  if (minor > 99999999999999n) throw new RangeError('Money amount exceeds database precision');
  return `${minor / 100n}.${String(minor % 100n).padStart(2, '0')}`;
}

export function calculateCommission(subtotal, percent) {
  const raw = String(percent).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) > 100) throw new RangeError('Invalid commission percent');
  const [whole, fraction = ''] = raw.split('.');
  const basisPoints = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  const cents = moneyMinorUnits(subtotal);
  const commission = (cents * basisPoints + 5000n) / 10000n;
  return `${commission / 100n}.${String(commission % 100n).padStart(2, '0')}`;
}


export function isValidCardNumber(value) {
  const digits = String(value ?? '').replace(/[\s-]/g, '');
  if (!/^\d{16}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}
