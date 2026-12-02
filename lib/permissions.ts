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
    "loe:write",
    "leave:approve:first_stage",
    "operational_requests:approve:first_stage",
    "dashboards:pillar",
    "dashboards:individual",
  ],
  consultant: [
    "consultants:read",
    "consultants:read:self",
    "consultants:write:self",
    "outputs:read",
    "outputs:read:assigned",
    "dependencies:read",
    "leave:request",
    "operational_requests:request",
    "isr:request",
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
