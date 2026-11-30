import test from 'node:test';
import assert from 'node:assert/strict';
import { canChangeOrderStatus, canAccessTicket } from '../src/rules.js';

test('restaurant can only advance its own order through preparation', () => {
  assert.equal(canChangeOrderStatus({role:'restaurant',current:'placed',next:'accepted',isBusinessOwner:true}),true);
  assert.equal(canChangeOrderStatus({role:'restaurant',current:'ready',next:'picked_up',isBusinessOwner:true}),false);
  assert.equal(canChangeOrderStatus({role:'restaurant',current:'placed',next:'accepted',isBusinessOwner:false}),false);
});
test('courier can only pick up and deliver an assigned order in sequence', () => {
  assert.equal(canChangeOrderStatus({role:'courier',current:'ready',next:'picked_up',isAssignedCourier:true}),true);
  assert.equal(canChangeOrderStatus({role:'courier',current:'ready',next:'delivered',isAssignedCourier:true}),false);
  assert.equal(canChangeOrderStatus({role:'courier',current:'ready',next:'picked_up',isAssignedCourier:false}),false);
});
test('terminal order states cannot be reopened even by admin', () => {
  assert.equal(canChangeOrderStatus({role:'admin',current:'cancelled',next:'accepted'}),false);
  assert.equal(canChangeOrderStatus({role:'admin',current:'delivered',next:'accepted'}),false);
  assert.equal(canChangeOrderStatus({role:'admin',current:'placed',next:'delivered'}),true);
});
test('support agents cannot read tickets assigned to another agent', () => {
  const ticket={user_id:'customer',assigned_to:'agent-2'};
  assert.equal(canAccessTicket({id:'agent-1',role:'support'},ticket),false);
  assert.equal(canAccessTicket({id:'customer',role:'support'},ticket),false);
  assert.equal(canAccessTicket({id:'agent-2',role:'support'},ticket),true);
  assert.equal(canAccessTicket({id:'agent-1',role:'support'},{...ticket,assigned_to:null}),true);
  assert.equal(canAccessTicket({id:'admin',role:'admin'},ticket),true);
});

test('courier cancellation penalty is applied only once after pickup', async () => {
  const { courierPenaltyForCancellation } = await import('../src/rules.js');
  const base={actorRole:'courier',actorId:'courier-1',courierId:'courier-1',status:'picked_up',alreadyApplied:false,configuredAmount:'125000'};
  assert.equal(courierPenaltyForCancellation(base),'125000.00');
  assert.equal(courierPenaltyForCancellation({...base,alreadyApplied:true}),0);
  assert.equal(courierPenaltyForCancellation({...base,status:'accepted'}),0);
  assert.equal(courierPenaltyForCancellation({...base,actorRole:'customer',actorId:'courier-1'}),0);
  assert.equal(courierPenaltyForCancellation({...base,actorRole:'admin'}),0);
  assert.throws(()=>courierPenaltyForCancellation({...base,configuredAmount:'bad'}),RangeError);
});

test('order totals use exact decimal arithmetic', async () => {
  const { calculateOrderTotal } = await import('../src/rules.js');
  assert.equal(calculateOrderTotal([{unitPrice:'1250.10',quantity:2},{unitPrice:'0.25',quantity:3}]),'2500.95');
  assert.throws(()=>calculateOrderTotal([{unitPrice:'-1',quantity:1}]),RangeError);
  assert.throws(()=>calculateOrderTotal([{unitPrice:'1.00',quantity:1.5}]),RangeError);
  assert.throws(()=>calculateOrderTotal([{unitPrice:'999999999999.99',quantity:99}]),RangeError);
});

test('unpaid orders cannot enter processing', async () => {
  const { paymentAllowsOrderProcessing } = await import('../src/rules.js');
  assert.equal(paymentAllowsOrderProcessing('awaiting_transfer'), false);
  assert.equal(paymentAllowsOrderProcessing('submitted'), false);
  assert.equal(paymentAllowsOrderProcessing('rejected'), false);
  assert.equal(paymentAllowsOrderProcessing('paid'), true);
});

test('money comparison uses exact minor units', async () => {
 const { moneyMinorUnits } = await import('../src/rules.js');
 assert.equal(moneyMinorUnits('10.5'), moneyMinorUnits(10.50));
 assert.equal(moneyMinorUnits('0.01'), 1n);
 assert.throws(() => moneyMinorUnits('1.001'));
});

test('delivery fee and commission are calculated in integer minor units', async () => {
 const { addMoney, calculateCommission } = await import('../src/rules.js');
 assert.equal(addMoney('99.99','0.02'),'100.01');
 assert.equal(calculateCommission('100.00','10'),'10.00');
 assert.equal(calculateCommission('0.05','10'),'0.01');
 assert.throws(() => calculateCommission('100','101'));
});

test('card-transfer destination must be a valid 16-digit Luhn card number', async () => {
  const { isValidCardNumber } = await import('../src/rules.js');
  assert.equal(isValidCardNumber('4532015112830366'), true);
  assert.equal(isValidCardNumber('4532 0151-1283 0366'), true);
  assert.equal(isValidCardNumber('4532015112830367'), false);
  assert.equal(isValidCardNumber('1234'), false);
  assert.equal(isValidCardNumber(''), false);
});

test('money addition enforces numeric(14,2) precision without floating-point rounding', async () => {
 const { addMoney, moneyMinorUnits, courierPenaltyForCancellation } = await import('../src/rules.js');
 assert.equal(addMoney('999999999999.98','0.01'),'999999999999.99');
 assert.throws(() => addMoney('999999999999.99','0.01'), RangeError);
 assert.throws(() => moneyMinorUnits('1000000000000.00'), RangeError);
 assert.equal(courierPenaltyForCancellation({actorRole:'courier',actorId:'c',courierId:'c',status:'picked_up',alreadyApplied:false,configuredAmount:'999999999999.99'}),'999999999999.99');
});
