export type Role = "admin" | "manager" | "consultant";

// Central permission matrix — API route handlers and server components call
// can(role, action) rather than scattering role checks around the codebase.
const PERMISSIONS: Record<Role, string[]> = {
  admin: ["*"],
  manager: [
    "consultants:read",
    "consultants:write",
    "consultants:write:own_team",
    "outputs:read",
    "outputs:write",
    "dependencies:read",
    "dependencies:write",
    "alignment:read",
    "alignment:write",
    "loe:write",
    "loe:read",
    "leave:read",
    "leave:balances:read",
    "leave:approve:first_stage",
    "operational_requests:approve:first_stage",
    "operational_requests:read",
    "isr:read",
    "isr:manage",
    "dashboards:pillar",
    "dashboards:individual",
  ],
  consultant: [
    "consultants:read",
    "consultants:read:self",
    "consultants:write:self",
    "outputs:read",
    "outputs:read:assigned",
    "outputs:write:self",
    "dependencies:read",
    "alignment:read",
    "leave:request",
    "leave:read:self",
    "leave:balances:read:self",
    "loe:read:self",
    "operational_requests:request",
    "operational_requests:read:self",
    "isr:request",
    "isr:read:self",
    "dashboards:individual:self",
  ],
};

export function can(role: Role, action: string): boolean {
  const grants = PERMISSIONS[role] ?? [];
  return grants.includes("*") || grants.includes(action);
}

// HR/leadership second-stage approvals and admin-only financial dashboards are
// modelled as a flag on top of role rather than a distinct role, since a person
// can be both a manager AND on the leadership approval layer.
export function isSecondStageApprover(role: Role, isLeadershipOrHR: boolean) {
  return role === "admin" || isLeadershipOrHR;
}
