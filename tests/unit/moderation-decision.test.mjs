import assert from 'node:assert/strict';
import test from 'node:test';
import { moderationDecisionInput, moderationDecisionResult } from '../../supabase/functions/_shared/moderation-decision.ts';

const command = { action: 'approve', expected_state: 'pending_review', revision_id: crypto.randomUUID(), listing_version: 3, revision_version: 2 };
test('moderation commands require typed complete optimistic preconditions and reject browser authority', () => {
  assert.equal(moderationDecisionInput(command).reason, null);
  for (const patch of [{ actor_id: crypto.randomUUID() }, { published: true }, { staff_role: 'admin' }, { status: 'approved' },
    { action: 'publish' }, { expected_state: undefined }, { expected_state: 'APPROVED' }, { revision_id: 'invalid' },
    { listing_version: 0 }, { listing_version: '3' }, { revision_version: 1.5 }, { revision_version: Number.MAX_SAFE_INTEGER + 1 }]) {
    assert.throws(() => moderationDecisionInput({ ...command, ...patch }), /INVALID_MODERATION_DECISION/);
  }
  for (const input of [null, [], true, 'approve']) assert.throws(() => moderationDecisionInput(input));
});
test('all adverse and reopening decisions require a bounded private reason', () => {
  for (const action of ['reject', 'hide', 'restore', 'reopen', 'keep_unavailable']) {
    assert.throws(() => moderationDecisionInput({ ...command, action }));
    assert.equal(moderationDecisionInput({ ...command, action, reason: '  Synthetic reason  ' }).reason, 'Synthetic reason');
  }
  for (const reason of ['', '  ', null, {}, 'x'.repeat(501)]) assert.throws(() => moderationDecisionInput({ ...command, reason }));
  assert.equal(moderationDecisionInput({ ...command, reason: '🧪'.repeat(500) }).reason.length, 1000);
});
test('report resolution requires its own version and explicit outcome; other decisions reject report fields', () => {
  const report = { ...command, action: 'resolve_report', reason: 'Synthetic investigation finished',
    report_id: crypto.randomUUID(), report_version: 1, report_outcome: 'resolved' };
  assert.equal(moderationDecisionInput(report).report_outcome, 'resolved');
  assert.equal(moderationDecisionInput({ ...report, report_outcome: 'dismissed' }).report_outcome, 'dismissed');
  for (const patch of [{ report_id: undefined }, { report_version: undefined }, { report_version: 0 }, { report_outcome: 'open' }, { report_outcome: ['resolved'] }, { reason: undefined }]) {
    assert.throws(() => moderationDecisionInput({ ...report, ...patch }));
  }
  for (const key of ['report_id', 'report_version', 'report_outcome']) assert.throws(() => moderationDecisionInput({ ...command, [key]: null }));
});
test('decision responses whitelist pointers and versions and fail closed on malformed database output', () => {
  const row = { id: crypto.randomUUID(), version: 4, status: 'published', revision_id: command.revision_id,
    revision_version: 3, published_revision_id: command.revision_id, report_id: null, report_version: null, report_status: null };
  assert.deepEqual(moderationDecisionResult({ ...row, reason: 'PRIVATE', reporter_id: 'PRIVATE', report_body: 'PRIVATE', storage_path: 'PRIVATE' }), row);
  for (const patch of [{ id: 'invalid' }, { version: 0 }, { revision_version: '3' }, { status: 'approved' },
    { published_revision_id: 'invalid' }, { report_version: 1 }, { report_id: crypto.randomUUID() }]) {
    assert.throws(() => moderationDecisionResult({ ...row, ...patch }), /INVALID_MODERATION_RESULT/);
  }
});
