import { strict as assert } from 'node:assert';
import {
  coalesceServiceDepartmentIdsInput,
  dualWriteServiceDepartmentIds,
  serviceAssignedDepartmentIds,
  serviceBelongsToDepartment,
  serviceNameClashesWithDepartments,
  serviceOverlapsDepartments,
} from './serviceDepartmentIds';

function runAssignedIdTests(): void {
  assert.deepEqual(
    serviceAssignedDepartmentIds({
      department_ids: [288, 277],
      department_id: 999,
    }),
    [288, 277]
  );
  assert.deepEqual(serviceAssignedDepartmentIds({ department_id: 277 }), [277]);
  assert.deepEqual(serviceAssignedDepartmentIds({ department_id: '288' }), [288]);
  assert.deepEqual(serviceAssignedDepartmentIds({ department_ids: [], department_id: 277 }), [
    277,
  ]);
  assert.deepEqual(serviceAssignedDepartmentIds(null), []);
}

function runMembershipTests(): void {
  const shared = { department_ids: [277, 288], department_id: 277 };
  assert.equal(serviceBelongsToDepartment(shared, 288), true);
  assert.equal(serviceBelongsToDepartment(shared, 300), false);
  assert.equal(serviceOverlapsDepartments(shared, [300, 288]), true);
  assert.equal(serviceOverlapsDepartments(shared, [300]), false);
  assert.equal(serviceBelongsToDepartment({ department_id: 277 }, 277), true);
}

function runDualWriteTests(): void {
  assert.deepEqual(dualWriteServiceDepartmentIds([288, 277, 288]), {
    department_ids: [288, 277],
    department_id: 288,
  });
  assert.deepEqual(coalesceServiceDepartmentIdsInput([277, 288], 999), [277, 288]);
  assert.deepEqual(coalesceServiceDepartmentIdsInput([], 277), [277]);
  assert.deepEqual(coalesceServiceDepartmentIdsInput(undefined, '288'), [288]);
}

function runNameClashTests(): void {
  const existing = [
    {
      id: 'a',
      name: 'Follow-up',
      department_ids: [277],
      department_id: 277,
    },
    {
      id: 'b',
      name: 'Follow-up',
      department_id: 300,
    },
  ];

  assert.deepEqual(
    serviceNameClashesWithDepartments('follow-up', [277, 288], existing),
    { departmentId: 277, existingId: 'a' }
  );
  assert.equal(
    serviceNameClashesWithDepartments('Follow-up', [288], existing),
    null
  );
  assert.equal(
    serviceNameClashesWithDepartments('Follow-up', [277], existing, 'a'),
    null
  );
}

runAssignedIdTests();
runMembershipTests();
runDualWriteTests();
runNameClashTests();
console.log('service department id helper tests passed');
