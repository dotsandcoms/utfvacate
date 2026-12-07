const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');
const { NextRequest, NextResponse } = require('next/server');

function loadHelper(file) {
  const absolute = path.resolve(file);
  const result = {};
  const js = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  new Function('exports', 'require', js)(result, () => {
    throw new Error('unexpected require');
  });
  return result;
}

const userDepartments = loadHelper('lib/user-departments.ts');
const source = ts.transpileModule(fs.readFileSync('app/api/users/route.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

let saved;
const admin = {
  auth: { admin: { updateUserById: async () => ({ error: null }) } },
  from: () => ({
    select: () => ({
      eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
      single: async () => ({ data: { user_id: 'new-user' }, error: null }),
    }),
    upsert: (profile) => {
      saved = profile;
      return {
        select: () => ({
          single: async () => ({ data: { user_id: profile.user_id }, error: null }),
        }),
      };
    },
  }),
};

const exportsObj = {};
vm.runInNewContext(source, {
  exports: exportsObj,
  console,
  Set,
  Map,
  Date,
  URL,
  Promise,
  Array,
  Object,
  Boolean,
  JSON,
  Error,
  require(name) {
    if (name === 'next/server') return { NextRequest, NextResponse };
    if (name === '@/lib/supabase/server') return { createAdminSupabaseClient: () => admin };
    if (name === '@/lib/security') {
      return {
        authorizeApi: async () => ({ user: { id: 'admin' }, response: null }),
        rejectCrossOrigin: () => null,
      };
    }
    if (name === '@/lib/invitation-errors') return { invitationError: () => '' };
    if (name === '@/lib/data') {
      return {
        getEmployees: async () => [
          { id: 'e1', employeeNo: '1', name: 'A', department: 'Ops', role: 'X', annualEntitlement: 1, sickEntitlement: 1 },
          { id: 'e2', employeeNo: '2', name: 'B', department: 'Finance', role: 'X', annualEntitlement: 1, sickEntitlement: 1 },
        ],
      };
    }
    if (name === '@/lib/user-departments') return userDepartments;
    if (name === '@/lib/utils') return { activeEmployees: (employees) => employees };
    if (name === '@/lib/auth') return {};
    throw new Error(name);
  },
});

(async () => {
  const response = await exportsObj.PATCH(new NextRequest('https://example.com/api/users', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: 'new-user',
      email: 'example@example.com',
      name: 'Example',
      role: 'cfo',
      active: true,
      departments: [],
    }),
  }));
  assert.equal(response.status, 200);
  assert.equal(saved.user_id, 'new-user');
  assert.equal(saved.role, 'cfo');
  assert.equal(saved.active, true);
  assert.equal(saved.department, null);
  assert.equal(Array.isArray(saved.departments), true);
  assert.equal(saved.departments.length, 0);

  const manager = await exportsObj.PATCH(new NextRequest('https://example.com/api/users', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: 'mgr',
      email: 'mgr@example.com',
      name: 'Manager',
      role: 'department_manager',
      active: true,
      departments: ['Ops', 'Finance'],
    }),
  }));
  assert.equal(manager.status, 200);
  assert.equal(saved.departments.join(','), 'Finance,Ops');
  assert.equal(saved.department, 'Finance');
  console.log('Missing-profile role-save regression passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
