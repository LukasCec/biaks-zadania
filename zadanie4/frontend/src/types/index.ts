export type Aggregation = "COUNT" | "SUM" | "AVG";
export type QueryStatus = "allowed" | "denied";
export type AttackStatus = "success" | "inaccurate" | "blocked" | "not_isolable";
export type QueryOutcome = "allowed" | "denied" | "not_executed";

export interface Employee {
  id: number;
  meno: string;
  oddelenie: string;
  vek: number;
}

export interface AggregateFilters {
  department: string | null;
  min_age: number | null;
  max_age: number | null;
}

export interface AggregateRequest {
  aggregation: Aggregation;
  filters: Partial<AggregateFilters>;
}

export interface AggregateResult {
  status: QueryStatus;
  aggregation: Aggregation;
  filters: AggregateFilters;
  sql: string;
  value: number | null;
  group_size: number | null;
  protections_applied: string[];
  denial_reason: string | null;
}

export interface HistoryEntry {
  id: number;
  created_at: string;
  source: "manual" | "attack" | "experiment";
  aggregation: Aggregation;
  filters: AggregateFilters;
  sql: string;
  status: QueryStatus;
  value: number | null;
  group_size: number | null;
  denial_reason: string | null;
}

export interface ProtectionConfig {
  min_group_enabled: boolean;
  min_group_size: number;
  similar_enabled: boolean;
  similar_limit: number;
  rounding_enabled: boolean;
  rounding_step: number;
  noise_enabled: boolean;
  noise_amplitude: number;
}

export interface AttackResult {
  employee: Employee;
  status: AttackStatus;
  query1: AggregateResult | null;
  query2: AggregateResult | null;
  derived_salary: number | null;
  explanation: string;
  protections_active: string[];
}

export interface ScenarioResult {
  scenario: string;
  protections: ProtectionConfig;
  active: string[];
  query1_status: QueryOutcome;
  query2_status: QueryOutcome;
  derived_salary: number | null;
  status: AttackStatus;
  explanation: string;
}

export interface ExperimentRecord extends ScenarioResult {
  id: number;
  created_at: string;
  run_id: string;
  employee: Employee;
}

export interface CompareResult {
  run_id: string;
  employee: Employee;
  scenarios: ScenarioResult[];
}

export type CompareMode = "current" | "all";
