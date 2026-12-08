import type { Aggregation, AggregateFilters, AttackStatus, QueryOutcome } from "../types";

const euro = new Intl.NumberFormat("sk-SK", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatMoney = (value: number) => euro.format(value);

export function formatValue(aggregation: Aggregation, value: number | null): string {
  if (value === null) return "-";
  return aggregation === "COUNT" ? String(value) : formatMoney(value);
}

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString("sk-SK");

export function describeFilters(filters: AggregateFilters): string {
  const parts: string[] = [];
  if (filters.department) parts.push(`oddelenie: ${filters.department}`);
  if (filters.min_age !== null) parts.push(`vek od ${filters.min_age}`);
  if (filters.max_age !== null) parts.push(`vek do ${filters.max_age}`);
  return parts.length > 0 ? parts.join(", ") : "bez filtrov";
}

export const attackStatusLabel: Record<AttackStatus, string> = {
  success: "Útok úspešný",
  inaccurate: "Nepresný odhad",
  blocked: "Útok zablokovaný",
  not_isolable: "Zamestnanca nie je možné izolovať",
};

export const attackStatusClass: Record<AttackStatus, string> = {
  success: "border-red-300 bg-red-50 text-red-800",
  inaccurate: "border-orange-300 bg-orange-50 text-orange-800",
  blocked: "border-green-300 bg-green-50 text-green-800",
  not_isolable: "border-gray-300 bg-gray-100 text-gray-700",
};

export const queryOutcomeLabel: Record<QueryOutcome, string> = {
  allowed: "Povolený",
  denied: "Zamietnutý",
  not_executed: "Nevykonaný",
};
