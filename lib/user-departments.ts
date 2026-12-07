/** Org departments that must always appear in access pickers. */
export const KNOWN_DEPARTMENTS = [
  "Building Operations",
  "Client Services",
  "Directors",
  "Finance",
  "HR & Compliance",
  "Internal Operations",
  "Letting",
  "Maintenance",
  "Property Management",
  "To confirm",
  "Utilities",
] as const;

/** Union known departments with live employee departments for pickers. */
export function mergeAvailableDepartments(live: readonly string[]): string[] {
  const byLower = new Map<string, string>();
  for (const entry of [...KNOWN_DEPARTMENTS, ...live]) {
    const value = String(entry ?? "").trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (!byLower.has(key)) byLower.set(key, value);
  }
  return [...byLower.values()].sort((a, b) => a.localeCompare(b));
}

/** Normalise department selections for app_users access profiles. */
export function normalizeDepartments(value: unknown, available?: readonly string[]): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string" && value.trim()
      ? [value]
      : [];
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const value = String(entry ?? "").trim();
    if (!value || value.length > 120) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(value);
  }
  cleaned.sort((a, b) => a.localeCompare(b));

  if (!available?.length) return cleaned;

  const byLower = new Map(available.map((entry) => [entry.toLowerCase(), entry]));
  const matched: string[] = [];
  const matchedSeen = new Set<string>();
  for (const entry of cleaned) {
    const canonical = byLower.get(entry.toLowerCase());
    if (!canonical || matchedSeen.has(canonical.toLowerCase())) continue;
    matchedSeen.add(canonical.toLowerCase());
    matched.push(canonical);
  }
  return matched.sort((a, b) => a.localeCompare(b));
}

export function formatDepartments(departments: readonly string[] | null | undefined): string {
  if (!departments?.length) return "All departments";
  if (departments.length === 1) return departments[0];
  if (departments.length === 2) return departments.join(", ");
  return `${departments[0]} +${departments.length - 1} more`;
}

export function departmentsEqual(
  left: readonly string[] | null | undefined,
  right: readonly string[] | null | undefined
): boolean {
  const a = normalizeDepartments(left ?? []);
  const b = normalizeDepartments(right ?? []);
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

/** Whether an employee department is covered by a manager assignment. */
export function departmentIsAllowed(
  employeeDepartment: string,
  allowedDepartments: readonly string[]
): boolean {
  if (!allowedDepartments.length) return false;
  const needle = employeeDepartment.trim().toLowerCase();
  return allowedDepartments.some((department) => department.toLowerCase() === needle);
}
