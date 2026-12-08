import { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, getDepartments, getHistory, runAggregate, tryDirectSalaryQuery } from "../api/client";
import { describeFilters, formatDateTime, formatValue } from "../components/format";
import {
  ErrorMessage,
  PageHeader,
  PrimaryButton,
  Section,
  SecondaryButton,
  SqlBlock,
  TableWrapper,
  inputClass,
  tdClass,
  thClass,
} from "../components/ui";
import type { AggregateResult, Aggregation, HistoryEntry } from "../types";

const DIRECT_QUERY_SQL = "SELECT plat FROM zamestnanci WHERE meno = 'Martin Kováč';";

function parseAge(text: string, label: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  if (!/^\d+$/.test(trimmed)) throw new Error(`${label} musí byť celé číslo.`);
  return Number(trimmed);
}

export default function AggregatesPage() {
  const [aggregation, setAggregation] = useState<Aggregation>("SUM");
  const [department, setDepartment] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [departments, setDepartments] = useState<string[]>([]);
  const [result, setResult] = useState<AggregateResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [directResponse, setDirectResponse] = useState<string | null>(null);

  const loadHistory = useCallback(() => {
    getHistory()
      .then(setHistory)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    getDepartments()
      .then(setDepartments)
      .catch((e: Error) => setError(e.message));
    loadHistory();
  }, [loadHistory]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const filters = {
        department: department === "" ? undefined : department,
        min_age: parseAge(minAge, "Minimálny vek"),
        max_age: parseAge(maxAge, "Maximálny vek"),
      };
      setResult(await runAggregate({ aggregation, filters }));
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
      loadHistory();
    }
  }

  async function showDirectQuery() {
    try {
      await tryDirectSalaryQuery();
      setDirectResponse("Neočakávané: server požiadavku prijal.");
    } catch (e) {
      setDirectResponse(e instanceof ApiError ? `Server odpovedal kódom ${e.status}: ${e.message}` : "Chyba.");
    }
  }

  return (
    <>
      <PageHeader title="Agregačné dotazy">
        Povolené sú iba agregácie COUNT, SUM a AVG s filtrom podľa oddelenia a veku. Dotaz sa zostaví a vykoná na
        backende; vlastné SQL zadať nemožno.
      </PageHeader>
      <ErrorMessage message={error} />

      <Section title="Nový dotaz">
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Agregácia
            <select className={inputClass} value={aggregation} onChange={(e) => setAggregation(e.target.value as Aggregation)}>
              <option value="COUNT">COUNT - počet zamestnancov</option>
              <option value="SUM">SUM - súčet platov</option>
              <option value="AVG">AVG - priemerný plat</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Oddelenie
            <select className={inputClass} value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">Všetky</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Minimálny vek
            <input className={`${inputClass} w-28`} inputMode="numeric" value={minAge} onChange={(e) => setMinAge(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Maximálny vek
            <input className={`${inputClass} w-28`} inputMode="numeric" value={maxAge} onChange={(e) => setMaxAge(e.target.value)} />
          </label>
          <PrimaryButton type="submit" disabled={submitting}>
            Vykonať dotaz
          </PrimaryButton>
        </form>

        {result && (
          <div className="mt-4 space-y-3">
            <div>
              <h3 className="mb-1 text-sm font-semibold">Použitý SQL dotaz (iba na čítanie)</h3>
              <SqlBlock sql={result.sql} />
            </div>
            <dl className="grid max-w-xl grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
              <dt className="font-medium">Stav:</dt>
              <dd className={result.status === "allowed" ? "text-green-800" : "text-red-800"}>
                {result.status === "allowed" ? "Povolený" : "Zamietnutý"}
              </dd>
              {result.status === "allowed" ? (
                <>
                  <dt className="font-medium">Výsledok:</dt>
                  <dd>{result.value === null ? "Prázdna množina - hodnotu nemožno vypočítať." : formatValue(result.aggregation, result.value)}</dd>
                  <dt className="font-medium">Počet záznamov:</dt>
                  <dd>{result.group_size}</dd>
                </>
              ) : (
                <>
                  <dt className="font-medium">Dôvod zamietnutia:</dt>
                  <dd>{result.denial_reason}</dd>
                </>
              )}
              <dt className="font-medium">Aplikované ochrany:</dt>
              <dd>{result.protections_applied.length > 0 ? result.protections_applied.join("; ") : "žiadne"}</dd>
            </dl>
          </div>
        )}
      </Section>

      <Section title="Priamy dotaz na plat (zakázaný)">
        <p className="mb-2 text-sm text-gray-700">
          Rozhranie nepodporuje výber platu konkrétnej osoby, ani s vypnutými ochranami. Takýto dotaz by prezradil
          dôverný údaj, preto ho API odmietne už pri validácii požiadavky.
        </p>
        <SqlBlock sql={DIRECT_QUERY_SQL} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SecondaryButton type="button" onClick={showDirectQuery}>
            Skúsiť odoslať
          </SecondaryButton>
          {directResponse && <span className="text-sm text-red-800">{directResponse}</span>}
        </div>
      </Section>

      <Section title="História dotazov">
        <TableWrapper>
          <table className="w-full min-w-176 border-collapse text-sm">
            <thead>
              <tr>
                <th className={thClass}>Čas</th>
                <th className={thClass}>Zdroj</th>
                <th className={thClass}>Agregácia</th>
                <th className={thClass}>Filtre</th>
                <th className={thClass}>Zverejnený výsledok</th>
                <th className={thClass}>Stav</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td className={tdClass}>{formatDateTime(h.created_at)}</td>
                  <td className={tdClass}>{h.source === "attack" ? "útok" : "manuálne"}</td>
                  <td className={tdClass}>{h.aggregation}</td>
                  <td className={tdClass}>
                    <code className="font-mono text-xs">{h.sql}</code>
                    <div className="text-xs text-gray-600">{describeFilters(h.filters)}</div>
                  </td>
                  <td className={tdClass}>{h.status === "allowed" ? formatValue(h.aggregation, h.value) : "-"}</td>
                  <td className={`${tdClass} ${h.status === "allowed" ? "text-green-800" : "text-red-800"}`}>
                    {h.status === "allowed" ? "Povolený" : "Zamietnutý"}
                    {h.denial_reason && <div className="text-xs text-gray-600">{h.denial_reason}</div>}
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td className={tdClass} colSpan={6}>
                    Zatiaľ nebol vykonaný žiadny dotaz.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableWrapper>
      </Section>
    </>
  );
}
