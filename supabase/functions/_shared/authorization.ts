export type AuthorizationContext = {
  id: string;
  account_type: "student" | "owner";
  status: "active";
  staff_role: "moderator" | "admin" | null;
};

export function bearerCredential(value: string | null) {
  if (value === null) return { token: null, malformed: false };
  const match = /^Bearer +([^\s,]{1,8192})$/i.exec(value);
  return match ? { token: match[1], malformed: false } : { token: null, malformed: true };
}

export function authorizationContext(value: unknown, verifiedUserId: string): AuthorizationContext | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const context = value as Record<string, unknown>;
  if (context.id !== verifiedUserId || (context.account_type !== "student" && context.account_type !== "owner") ||
      context.status !== "active" || (context.staff_role !== null && context.staff_role !== "moderator" && context.staff_role !== "admin")) return null;
  return { id: verifiedUserId, account_type: context.account_type as AuthorizationContext["account_type"],
    status: "active", staff_role: context.staff_role as AuthorizationContext["staff_role"] };
}

export function expectedVersion(ifMatch: string | null, bodyVersion: unknown): number | null {
  const header = ifMatch === null ? undefined : /^"([1-9][0-9]*)"$/.exec(ifMatch)?.[1];
  if (ifMatch !== null && header === undefined) return null;
  if (bodyVersion !== undefined && (!Number.isSafeInteger(bodyVersion) || (bodyVersion as number) < 1)) return null;
  const value = header === undefined ? bodyVersion : Number(header);
  if (!Number.isSafeInteger(value) || (value as number) < 1 ||
      (header !== undefined && bodyVersion !== undefined && Number(header) !== bodyVersion)) return null;
  return value as number;
}
