// External inputs are commands plus optimistic preconditions, never trusted state.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions = ['approve', 'reject', 'hide', 'restore', 'reopen', 'keep_unavailable', 'resolve_report'];
const states = ['draft', 'pending_review', 'published', 'rejected', 'paused', 'unavailable', 'hidden', 'archived'];
export const decisionKeys = ['action', 'expected_state', 'revision_id', 'listing_version', 'revision_version', 'reason',
  'report_id', 'report_version', 'report_outcome'];
const positive = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const id = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);

export function moderationDecisionInput(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_MODERATION_DECISION');
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some(k => !decisionKeys.includes(k)) || typeof v.action !== 'string' || !actions.includes(v.action) ||
      typeof v.expected_state !== 'string' || !states.includes(v.expected_state) || !id(v.revision_id) ||
      !positive(v.listing_version) || !positive(v.revision_version)) throw new Error('INVALID_MODERATION_DECISION');
  const reason = typeof v.reason === 'string' ? v.reason.trim() : null;
  if ((v.reason !== undefined && (!reason || [...reason].length > 500)) || (v.action !== 'approve' && !reason)) {
    throw new Error('INVALID_MODERATION_DECISION');
  }
  if (v.action === 'resolve_report' ? (!id(v.report_id) || !positive(v.report_version) || typeof v.report_outcome !== 'string' || !['resolved', 'dismissed'].includes(v.report_outcome))
    : ['report_id', 'report_version', 'report_outcome'].some(k => v[k] !== undefined)) throw new Error('INVALID_MODERATION_DECISION');
  return { action: v.action, expected_state: v.expected_state, revision_id: v.revision_id,
    listing_version: v.listing_version, revision_version: v.revision_version, reason,
    report_id: v.action === 'resolve_report' ? v.report_id as string : null,
    report_version: v.action === 'resolve_report' ? v.report_version as number : null,
    report_outcome: v.action === 'resolve_report' ? v.report_outcome as 'resolved' | 'dismissed' : null };
}

export function moderationDecisionResult(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('INVALID_MODERATION_RESULT');
  const v = value as Record<string, unknown>;
  if (!id(v.id) || !positive(v.version) || typeof v.status !== 'string' || !states.includes(v.status) ||
      !id(v.revision_id) || !positive(v.revision_version) || (v.published_revision_id !== null && !id(v.published_revision_id)) ||
      (v.report_id === null ? (v.report_version !== null || v.report_status !== null)
        : (!id(v.report_id) || !positive(v.report_version) || typeof v.report_status !== 'string' || !['resolved', 'dismissed'].includes(v.report_status)))) {
    throw new Error('INVALID_MODERATION_RESULT');
  }
  return { id: v.id, version: v.version, status: v.status, revision_id: v.revision_id,
    revision_version: v.revision_version, published_revision_id: v.published_revision_id,
    report_id: v.report_id, report_version: v.report_version, report_status: v.report_status };
}
