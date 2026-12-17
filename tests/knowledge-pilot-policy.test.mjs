import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessPilotResource as allowed, canRegisterPilotDocument as register } from '../src/lib/knowledge/pilot-policy.ts';

const actor = (...grants) => ({ tenantId: 'tenant-a', userId: 'staff-a', active: true, approvalStatus: 'APPROVED', grants });
const resource = (patch = {}) => ({ tenantId: 'tenant-a', documentId: 'doc-a', versionId: 'v1', kind: 'COMMON', releaseState: 'RELEASED', versionState: 'APPROVED', documentRevoked: false, activeVersionId: 'v1', reviewVersionId: null, ...patch });
const design = (patch = {}) => resource({ kind: 'DESIGN', releaseState: 'UNRELEASED', ...patch });
const review = (patch = {}) => resource({ versionId: 'v2', reviewVersionId: 'v2', versionState: 'REVIEW', ...patch });

test('approved common readers can read but not mutate', () => {
  const a = actor('common_reader');
  assert.equal(allowed(a, resource(), 'read'), true);
  for (const action of ['revise', 'approve', 'revoke', 'release']) assert.equal(allowed(a, resource(), action), false);
});
test('unreleased designs exclude common readers and registrars', () => {
  for (const a of [actor('common_reader'), actor('common_registrar'), actor()]) assert.equal(allowed(a, design(), 'read'), false);
});
test('design editor can read/revise but cannot approve or release', () => {
  const a = actor('design_editor');
  assert.equal(allowed(a, design(), 'read'), true);
  assert.equal(allowed(a, design(), 'revise'), true);
  assert.equal(allowed(a, design(), 'release'), false);
  assert.equal(allowed(a, review({ kind: 'DESIGN', releaseState: 'UNRELEASED' }), 'approve'), false);
});
test('manager may read and approve design without byte-write permission', () => {
  const a = actor('approval_manager');
  assert.equal(allowed(a, design(), 'read'), true);
  assert.equal(allowed(a, design(), 'revise'), false);
  assert.equal(register(a, 'tenant-a', 'DESIGN'), false);
  assert.equal(allowed(a, review({ kind: 'DESIGN', releaseState: 'UNRELEASED' }), 'approve'), true);
});
test('approval decision is pure and does not publish', () => {
  const r = review({ kind: 'DESIGN', releaseState: 'UNRELEASED' });
  const before = structuredClone(r);
  assert.equal(allowed(actor('approval_manager'), r, 'approve'), true);
  assert.deepEqual(r, before);
  assert.equal(allowed(actor('approval_manager'), r, 'release'), false);
  assert.equal(allowed(actor('common_reader'), design(), 'read'), false);
});
test('release requires manager and active approved design', () => {
  assert.equal(allowed(actor('approval_manager'), design(), 'release'), true);
  assert.equal(allowed(actor('approval_manager'), resource(), 'release'), false);
  assert.equal(allowed(actor('common_reader'), design({ releaseState: 'RELEASED' }), 'read'), true);
});
test('review version is hidden from ordinary readers and old approved version remains readable', () => {
  assert.equal(allowed(actor('common_reader'), review(), 'read'), false);
  assert.equal(allowed(actor('approval_manager'), review(), 'read'), true);
  assert.equal(allowed(actor('common_reader'), resource({ reviewVersionId: 'v2' }), 'read'), true);
});
test('historical and inconsistent versions fail closed', () => {
  for (const r of [resource({ versionId: 'v0' }), resource({ versionState: 'REVIEW' }), review({ versionState: 'APPROVED' }), resource({ reviewVersionId: 'v1' })]) {
    for (const action of ['read', 'revise', 'approve', 'revoke', 'release']) assert.equal(allowed(actor('approval_manager', 'design_editor', 'common_registrar'), r, action), false);
  }
});
test('cross-tenant requests cannot read or register', () => {
  assert.equal(allowed(actor('approval_manager'), resource({ tenantId: 'tenant-b' }), 'read'), false);
  assert.equal(register(actor('common_registrar'), 'tenant-b', 'COMMON'), false);
});
test('inactive, pending, absent and malformed actors fail closed', () => {
  for (const a of [null, {}, { ...actor('common_reader'), active: false }, { ...actor('common_reader'), active: 'true' }, { ...actor('common_reader'), approvalStatus: 'PENDING' }, { ...actor('common_reader'), grants: null }, { ...actor('common_reader'), userId: '' }]) {
    assert.equal(allowed(a, resource(), 'read'), false);
    assert.equal(register(a, 'tenant-a', 'COMMON'), false);
  }
});
test('revocation blocks every regular content action, including manager', () => {
  for (const action of ['read', 'revise', 'approve', 'revoke', 'release']) assert.equal(allowed(actor('approval_manager', 'design_editor', 'common_registrar'), design({ documentRevoked: true }), action), false);
});
test('unknown classification or state cannot fall through to common access', () => {
  for (const patch of [{ kind: 'UNKNOWN' }, { releaseState: 'UNKNOWN' }, { versionState: 'UNKNOWN' }, { documentRevoked: undefined }, { reviewVersionId: undefined }, { tenantId: '' }, { releaseState: 'UNRELEASED' }]) assert.equal(allowed(actor('common_reader'), resource(patch), 'read'), false);
  assert.equal(allowed(actor('common_reader'), null, 'read'), false);
  assert.equal(allowed(actor('common_reader'), resource(), 'unknown'), false);
});
test('explicit registration grants do not derive from ADMIN or reader labels', () => {
  assert.equal(register(actor('common_registrar'), 'tenant-a', 'COMMON'), true);
  assert.equal(register(actor('design_editor'), 'tenant-a', 'DESIGN'), true);
  for (const a of [actor('ADMIN'), actor('common_reader'), actor('approval_manager')]) assert.equal(register(a, 'tenant-a', 'COMMON'), false);
  assert.equal(register(actor('common_registrar'), 'tenant-a', 'UNKNOWN'), false);
});
test('draft or rejected versions cannot be approved without submission', () => {
  for (const versionState of ['DRAFT', 'REJECTED']) assert.equal(allowed(actor('approval_manager'), review({ versionState }), 'approve'), false);
});
