const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file) {
  const absolute = path.resolve(file);
  const result = {};
  const js = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  new Function('exports', 'require', js)(result, (name) => {
    if (name.startsWith('./')) return load(path.resolve(path.dirname(absolute), `${name}.ts`));
    return require(name);
  });
  return result;
}

const {
  normalizeDepartments,
  formatDepartments,
  departmentIsAllowed,
  mergeAvailableDepartments,
  KNOWN_DEPARTMENTS,
} = load('lib/user-departments.ts');

assert.deepEqual(
  normalizeDepartments([' Ops ', 'Finance', 'ops'], ['Operations', 'Finance', 'Ops']),
  ['Finance', 'Ops']
);
assert.equal(formatDepartments(['Ops']), 'Ops');
assert.equal(formatDepartments(['Ops', 'Finance', 'HR']), 'Ops +2 more');
assert.equal(departmentIsAllowed('Ops', ['Finance', 'Ops']), true);
assert.equal(departmentIsAllowed('HR', ['Finance', 'Ops']), false);
assert.equal(departmentIsAllowed('Ops', []), false);
assert.ok(KNOWN_DEPARTMENTS.includes('Property Manager'));
assert.deepEqual(
  mergeAvailableDepartments(['Finance', 'Ops']),
  ['Finance', 'Ops', 'Property Manager']
);
assert.deepEqual(
  mergeAvailableDepartments(['property manager', 'Finance']),
  ['Finance', 'Property Manager']
);
assert.equal(
  normalizeDepartments(['Property Manager'], mergeAvailableDepartments(['Ops']))[0],
  'Property Manager'
);
console.log('User department access checks passed.');
