import type { Context } from "hono";
import { AppError } from "./error.js";

export const WorkspaceRoles = ["owner", "admin", "editor", "viewer"] as const;
export type WorkspaceRole = (typeof WorkspaceRoles)[number];

const EDIT_ROLES: ReadonlySet<WorkspaceRole> = new Set([
  "owner",
  "admin",
  "editor",
]);

export function roleCanEdit(role: WorkspaceRole): boolean {
  return EDIT_ROLES.has(role);
}

export function parseRole(raw: string): WorkspaceRole | undefined {
  const normalized = raw.trim().toLowerCase();
  return (WorkspaceRoles as readonly string[]).includes(normalized)
    ? (normalized as WorkspaceRole)
    : undefined;
}

export interface AuthContext {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
}

export function nowUnixMs(): number {
  return Date.now();
}

/**
 * Extracts auth context from either:
 * 1. `Authorization: Bearer <user_id>:<workspace_id>:<role>` (dev/integration token format)
 * 2. HttpOnly `Cookie: access_token=<user_id>:<workspace_id>:<role>`
 *
 * NOTE: Replace parseToken with HS256/EdDSA JWT verification (jose)
 * using JWT_SECRET before enabling production traffic.
 */
export function extractAuth(c: Context): AuthContext {
  const rawToken = extractBearer(c) ?? extractCookie(c, "access_token");
  if (!rawToken) {
    throw AppError.unauthorized("Missing authentication token.");
  }
  return parseToken(rawToken);
}

function extractBearer(c: Context): string | undefined {
  const value = c.req.header("authorization");
  if (!value) return undefined;
  const match = /^bearer\s+(.*)$/i.exec(value);
  const token = match?.[1]?.trim();
  return token ? token : undefined;
}

function extractCookie(c: Context, name: string): string | undefined {
  const header = c.req.header("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq).trim() === name) {
      const value = trimmed.slice(eq + 1).trim();
      if (value) return value;
    }
  }
  return undefined;
}

function parseToken(token: string): AuthContext {
  const parts = token.split(":");
  const invalid = () => AppError.unauthorized("Invalid token format.");
  const [userId, workspaceId, roleRaw, ...rest] = parts;
  if (!userId || !workspaceId || !roleRaw || rest.length > 0) {
    throw invalid();
  }
  const role = parseRole(roleRaw);
  if (!role) {
    throw AppError.unauthorized("Invalid workspace role in token.");
  }
  return { userId, workspaceId, role };
}

export function requireWorkspaceAccess(
  auth: AuthContext,
  workspaceId: string,
): void {
  if (auth.workspaceId !== workspaceId) {
    throw AppError.forbidden("You do not have access to this workspace.");
  }
}

export function requireEditorRole(auth: AuthContext): void {
  if (!roleCanEdit(auth.role)) {
    throw AppError.forbidden("Editor, admin, or owner role is required.");
  }
}
