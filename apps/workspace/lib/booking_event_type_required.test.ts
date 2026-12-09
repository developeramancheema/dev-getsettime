import { strict as assert } from 'node:assert';
import { required_booking_event_type_id } from './booking_event_type_required';

assert.equal(required_booking_event_type_id(null), null);
assert.equal(required_booking_event_type_id(undefined), null);
assert.equal(required_booking_event_type_id(''), null);
assert.equal(required_booking_event_type_id('   '), null);
assert.equal(required_booking_event_type_id(316), '316');
assert.equal(required_booking_event_type_id(' 316 '), '316');

console.log('booking_event_type_required tests passed');
