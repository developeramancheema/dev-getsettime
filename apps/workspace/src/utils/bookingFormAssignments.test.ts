import { strict as assert } from 'node:assert';
import {
  eventTypeAssignedDepartmentIds,
  eventTypeAssignedServiceIds,
  eventTypeExplicitProviderIds,
  filterDepartmentsForEventType,
  filterEventTypesForServiceProvider,
  filterEventTypesOwnedByServiceProvider,
  filterProvidersForEventType,
} from './bookingFormUtils';
import type { Department } from '@/src/types/bookingForm';

const OWNER = '11111111-1111-1111-1111-111111111111';
const PROVIDER_A = '22222222-2222-2222-2222-222222222222';
const PROVIDER_B = '33333333-3333-3333-3333-333333333333';

const departments = [
  { id: 277, name: 'Cardiology', description: null, status: 'active' },
  { id: 288, name: 'Dermatology', description: null, status: 'active' },
] as unknown as Department[];

const providers = [{ id: OWNER }, { id: PROVIDER_A }, { id: PROVIDER_B }];

function runDepartmentScopeTests(): void {
  assert.deepEqual(
    filterDepartmentsForEventType(departments, { department_id: 288 }).map((d) => d.id),
    [288]
  );

  assert.deepEqual(
    filterDepartmentsForEventType(departments, {
      department_ids: [277, 288],
    }).map((d) => d.id),
    [277, 288]
  );

  assert.deepEqual(
    eventTypeAssignedDepartmentIds({
      department_ids: [288, 277],
      department_id: 999,
    }),
    ['288', '277']
  );

  // Legacy event types carry no assignment, so every department stays bookable.
  assert.equal(filterDepartmentsForEventType(departments, { department_id: null }).length, 2);
  assert.equal(filterDepartmentsForEventType(departments, null).length, 2);

  // Ids arrive as text from public selects.
  assert.deepEqual(
    filterDepartmentsForEventType(departments, { department_id: '277' }).map((d) => d.id),
    [277]
  );
}

function runServiceScopeTests(): void {
  const svcA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const svcB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  assert.deepEqual(
    eventTypeAssignedServiceIds({ service_ids: [svcA, svcB], service_id: 'ignored' }),
    [svcA, svcB]
  );
  assert.deepEqual(eventTypeAssignedServiceIds({ service_id: svcA }), [svcA]);
  assert.deepEqual(eventTypeAssignedServiceIds({}), []);
}

function runProviderScopeTests(): void {
  assert.deepEqual(
    filterProvidersForEventType(providers, {
      service_provider_ids: [PROVIDER_A],
      owner_id: OWNER,
    }).map((p) => p.id),
    [PROVIDER_A]
  );

  // Empty explicit list: booking forms keep all department providers (no owner fallback).
  assert.deepEqual(
    filterProvidersForEventType(providers, {
      service_provider_ids: [],
      owner_id: OWNER,
    }).map((p) => p.id),
    [OWNER, PROVIDER_A, PROVIDER_B]
  );

  assert.deepEqual(
    eventTypeExplicitProviderIds({
      service_provider_ids: [],
      owner_id: OWNER,
    }),
    []
  );

  assert.equal(filterProvidersForEventType(providers, null).length, 3);
}

function runEventTypeScopeTests(): void {
  const assigned_to_a = { id: 'a', service_provider_ids: [PROVIDER_A], owner_id: OWNER };
  const owned_only = { id: 'b', service_provider_ids: [], owner_id: OWNER };
  const owned_by_a = {
    id: 'c',
    service_provider_ids: [PROVIDER_A],
    owner_id: PROVIDER_A,
  };
  const event_types = [assigned_to_a, owned_only, owned_by_a];

  // Host eligibility (admin form): assigned providers can host even if they don't own.
  assert.deepEqual(
    filterEventTypesForServiceProvider(event_types, PROVIDER_A).map((et) => et.id),
    ['a', 'c']
  );
  // The owner loses host access once the type is assigned to other hosts only.
  assert.deepEqual(
    filterEventTypesForServiceProvider(event_types, OWNER).map((et) => et.id),
    ['b']
  );
  assert.deepEqual(
    filterEventTypesForServiceProvider(event_types, PROVIDER_B).map((et) => et.id),
    []
  );
  assert.equal(filterEventTypesForServiceProvider(event_types, null).length, 3);

  // SP catalog / public SP link: only types that provider owns.
  assert.deepEqual(
    filterEventTypesOwnedByServiceProvider(event_types, PROVIDER_A).map((et) => et.id),
    ['c']
  );
  assert.deepEqual(
    filterEventTypesOwnedByServiceProvider(event_types, OWNER).map((et) => et.id),
    ['a', 'b']
  );
  assert.deepEqual(
    filterEventTypesOwnedByServiceProvider(event_types, PROVIDER_B).map((et) => et.id),
    []
  );
}

runDepartmentScopeTests();
runServiceScopeTests();
runProviderScopeTests();
runEventTypeScopeTests();
console.log('booking form assignment scoping tests passed');
