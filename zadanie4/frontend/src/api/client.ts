import type {
  AggregateRequest,
  AggregateResult,
  AttackResult,
  CompareMode,
  CompareResult,
  Employee,
  ExperimentRecord,
  HistoryEntry,
  ProtectionConfig,
} from "../types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Server nie je dostupný. Skontrolujte, či beží backend.", 0);
  }

  if (!response.ok) {
    let message = `Chyba servera (${response.status}).`;
    try {
      const data = await response.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      }
    } catch {
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export const getEmployees = () => request<Employee[]>("/api/employees");
export const getDepartments = () => request<string[]>("/api/departments");
export const runAggregate = (payload: AggregateRequest) =>
  request<AggregateResult>("/api/aggregate", "POST", payload);
export const getHistory = () => request<HistoryEntry[]>("/api/queries/history");
export const runAttack = (employeeId: number) =>
  request<AttackResult>("/api/attack/run", "POST", { employee_id: employeeId });
export const getProtection = () => request<ProtectionConfig>("/api/protection");
export const saveProtection = (config: ProtectionConfig) =>
  request<ProtectionConfig>("/api/protection", "PUT", config);
export const runComparison = (employeeId: number, mode: CompareMode) =>
  request<CompareResult>("/api/experiments/compare", "POST", { employee_id: employeeId, mode });
export const getExperiments = () => request<ExperimentRecord[]>("/api/experiments");

export const tryDirectSalaryQuery = () =>
  request<unknown>("/api/aggregate", "POST", {
    aggregation: "SELECT",
    columns: ["plat"],
    filters: { meno: "Martin Kováč" },
  });
