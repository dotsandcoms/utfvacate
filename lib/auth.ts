import { cache } from "react";
import { redirect } from "next/navigation";
import { createAdminSupabaseClient, createServerSupabaseClient } from "./supabase/server";
import type { Employee, LeaveRequest } from "./types";
import { departmentIsAllowed, normalizeDepartments } from "./user-departments";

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

const VALID_ROLES = new Set<AppRole>(["admin", "cfo", "department_manager"]);

function bootstrapEmails() {
  return new Set(
    (process.env.BOOTSTRAP_ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

function profileDepartments(profile: {
  departments?: string[] | null;
  department?: string | null;
}): string[] {
  if (Array.isArray(profile.departments) && profile.departments.length > 0) {
    return normalizeDepartments(profile.departments);
  }
  return normalizeDepartments(profile.department);
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const email = String(claims.email ?? "").trim().toLowerCase();
  if (!email) return null;

  const admin = createAdminSupabaseClient();
  let profile: {
    user_id: string;
    email: string;
    full_name: string | null;
    role: string;
    department: string | null;
    departments?: string[] | null;
    active: boolean;
  } | null = null;

  {
    const first = await admin
      .from("app_users")
      .select("user_id,email,full_name,role,department,departments,active")
      .eq("user_id", claims.sub)
      .maybeSingle();
    if (first.error && first.error.code !== "PGRST205" && first.error.code !== "42P01" && first.error.code !== "42703") {
      throw first.error;
    }
    if (first.data) profile = first.data;
    else if (first.error?.code === "42703") {
      const legacy = await admin
        .from("app_users")
        .select("user_id,email,full_name,role,department,active")
        .eq("user_id", claims.sub)
        .maybeSingle();
      if (legacy.error && legacy.error.code !== "PGRST205" && legacy.error.code !== "42P01") {
        throw legacy.error;
      }
      profile = legacy.data;
    }
  }

  if (profile && VALID_ROLES.has(profile.role as AppRole)) {
    const departments =
      profile.role === "department_manager" ? profileDepartments(profile) : [];
    return {
      id: profile.user_id,
      email: profile.email,
      name: profile.full_name?.trim() || profile.email,
      role: profile.role as AppRole,
      department: departments[0] ?? null,
      departments,
      active: profile.active === true,
      bootstrap: false,
    };
  }

  if (bootstrapEmails().has(email)) {
    const bootstrapProfile = {
      user_id: String(claims.sub),
      email,
      full_name: String(claims.user_metadata?.full_name ?? email),
      role: "admin" as const,
      department: null,
      departments: [] as string[],
      active: true,
      updated_at: new Date().toISOString(),
    };
    // Once the migration exists, materialise the allowlisted bootstrap admin
    // as a normal profile. The allowlist can then be removed safely.
    await admin.from("app_users").upsert(bootstrapProfile).then(() => undefined);
    return {
      id: String(claims.sub),
      email,
      name: bootstrapProfile.full_name,
      role: "admin",
      department: null,
      departments: [],
      active: true,
      bootstrap: true,
    };
  }

  return null;
});

export async function requireUser(roles?: readonly AppRole[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.active) redirect("/unauthorized");
  if (roles && !roles.includes(user.role)) redirect("/unauthorized");
  return user;
}

/** Finance figures, payroll exports and day-rate values. */
export function canAccessPayroll(user: CurrentUser) {
  return user.role === "admin" || user.role === "cfo";
}

export function canViewFinance(user: CurrentUser) {
  return canAccessPayroll(user);
}

export function canManageUsers(user: CurrentUser) {
  return user.role === "admin";
}

export function scopeEmployees(user: CurrentUser, employees: Employee[]) {
  if (user.role !== "department_manager") return employees;
  return employees.filter((employee) => departmentIsAllowed(employee.department, user.departments));
}

export function scopeRequests(
  user: CurrentUser,
  employees: Employee[],
  requests: LeaveRequest[]
) {
  const scopedEmployees = scopeEmployees(user, employees);
  const ids = new Set(scopedEmployees.map((employee) => employee.id));
  return {
    employees: scopedEmployees,
    requests: requests.filter((request) => ids.has(request.employeeId)),
  };
}
