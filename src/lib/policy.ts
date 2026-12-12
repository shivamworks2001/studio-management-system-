import type { Role } from "@prisma/client";
export const staffRoles: Role[] = ["PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR"];
const operations = [
  "clients",
  "leads",
  "services",
  "packages",
  "bookings",
  "events",
  "projects",
  "employees",
  "assignments",
  "tasks",
  "milestones",
  "attendance",
  "leave",
  "equipment",
  "allocations",
  "maintenance",
  "galleries",
  "media",
  "deliveries",
  "contracts",
  "communications",
  "feedback",
  "notifications",
  "support-tickets",
];
const finance = [
  "invoices",
  "invoice-items",
  "payments",
  "expenses",
  "expense-categories",
  "quotations",
];
export function allowed(role: Role, module: string, write = false) {
  if (role === "STUDIO_OWNER") return true;
  if (role === "SUPER_ADMIN") return false;
  if (role === "STUDIO_ADMIN") return operations.includes(module);
  if (role === "ACCOUNTANT")
    return (
      finance.includes(module) ||
      (!write &&
        ["clients", "bookings", "projects", "packages"].includes(module))
    );
  if (staffRoles.includes(role))
    return (
      write
        ? ["tasks", "projects"]
        : [
            "projects",
            "tasks",
            "milestones",
            "assignments",
            "equipment",
            "allocations",
            "galleries",
            "media",
            "bookings",
            "events",
          ]
    ).includes(module);
  if (role === "CLIENT")
    return (
      write
        ? []
        : [
            "bookings",
            "quotations",
            "invoices",
            "invoice-items",
            "payments",
            "galleries",
            "media",
            "selections",
            "comments",
            "deliveries",
            "contracts",
            "feedback",
          ]
    ).includes(module);
  return false;
}
