/** Client-safe auth types and access helpers (no server-only imports). */

export type AppRole = "admin" | "cfo" | "department_manager";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  /** @deprecated Prefer departments. First assigned department for legacy callers. */
  department: string | null;
  /** Departments a manager may view. Empty for admin/CFO (organisation-wide). */
  departments: string[];
  active: boolean;
  bootstrap: boolean;
}

/** Finance figures, payroll exports and day-rate values. */
export function canAccessPayroll(user: Pick<CurrentUser, "role">) {
  return user.role === "admin" || user.role === "cfo";
}

export function canViewFinance(user: Pick<CurrentUser, "role">) {
  return canAccessPayroll(user);
}

export function canManageUsers(user: Pick<CurrentUser, "role">) {
  return user.role === "admin";
}
