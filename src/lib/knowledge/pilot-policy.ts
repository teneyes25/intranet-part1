/**
 * Pure Phase 1 policy, not yet wired to routes. Inputs MUST be built from fresh
 * server-side staff grants and catalog rows, never client-supplied contexts.
 * State writes still require transactional revision/version checks in service.
 */
export type PilotGrant = "common_reader" | "common_registrar" | "design_editor" | "approval_manager";
export type PilotAction = "read" | "revise" | "approve" | "revoke" | "release";
export type PilotActor = {
  tenantId: string;
  userId: string;
  active: boolean;
  approvalStatus: "APPROVED" | "PENDING" | "REJECTED";
  grants: readonly PilotGrant[];
};
export type PilotResource = {
  tenantId: string;
  documentId: string;
  versionId: string;
  kind: "COMMON" | "DESIGN";
  releaseState: "UNRELEASED" | "RELEASED";
  versionState: "DRAFT" | "REVIEW" | "APPROVED" | "REJECTED";
  documentRevoked: boolean;
  activeVersionId: string | null;
  reviewVersionId: string | null;
};

const nonempty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const optionalId = (v: unknown) => v === null || nonempty(v);

function validActor(a: PilotActor): boolean {
  return !!a && nonempty(a.tenantId) && nonempty(a.userId)
    && a.active === true && a.approvalStatus === "APPROVED"
    && Array.isArray(a.grants) && a.grants.every(g => typeof g === "string");
}

function validResource(r: PilotResource): boolean {
  return !!r && nonempty(r.tenantId) && nonempty(r.documentId) && nonempty(r.versionId)
    && ["COMMON", "DESIGN"].includes(r.kind)
    && ["UNRELEASED", "RELEASED"].includes(r.releaseState)
    && ["DRAFT", "REVIEW", "APPROVED", "REJECTED"].includes(r.versionState)
    && typeof r.documentRevoked === "boolean"
    && optionalId(r.activeVersionId) && optionalId(r.reviewVersionId)
    && (r.kind !== "COMMON" || r.releaseState === "RELEASED")
    && !(r.activeVersionId !== null && r.activeVersionId === r.reviewVersionId);
}

/** Create only: server supplies the target tenant and persisted document kind. */
export function canRegisterPilotDocument(a: PilotActor, tenantId: string, kind: PilotResource["kind"]): boolean {
  if (!validActor(a) || !nonempty(tenantId) || a.tenantId !== tenantId) return false;
  if (kind === "COMMON") return a.grants.includes("common_registrar");
  if (kind === "DESIGN") return a.grants.includes("design_editor");
  return false;
}

/** Same decision must guard metadata, preview, bytes, search and relation ends. */
export function canAccessPilotResource(a: PilotActor, r: PilotResource, action: PilotAction): boolean {
  if (!validActor(a) || !validResource(r) || a.tenantId !== r.tenantId || r.documentRevoked) return false;
  const manager = a.grants.includes("approval_manager");
  const editor = a.grants.includes("design_editor");
  const registrar = a.grants.includes("common_registrar");
  const active = r.versionId === r.activeVersionId && r.versionState === "APPROVED";
  const pending = r.versionId === r.reviewVersionId && r.versionState !== "APPROVED";
  if (!active && !pending) return false;

  switch (action) {
    case "read":
      if (r.kind === "DESIGN" && r.releaseState === "UNRELEASED") return editor || manager;
      if (manager || (r.kind === "DESIGN" ? editor : registrar)) return true;
      return active && a.grants.includes("common_reader");
    case "revise":
      return r.kind === "DESIGN" ? editor : registrar;
    case "approve":
      return manager && pending && r.versionState === "REVIEW";
    case "revoke":
      return manager;
    case "release":
      return manager && r.kind === "DESIGN" && r.releaseState === "UNRELEASED" && active;
    default:
      return false;
  }
}
