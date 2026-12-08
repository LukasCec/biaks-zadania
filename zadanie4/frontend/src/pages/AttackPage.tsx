import { useEffect, useState } from "react";
import { getEmployees, getProtection, runAttack } from "../api/client";
import EmployeePicker from "../components/EmployeePicker";
import { formatMoney, formatValue } from "../components/format";
import { ErrorMessage, PageHeader, PrimaryButton, Section, SqlBlock, StatusBadge } from "../components/ui";
import type { AggregateResult, AttackResult, Employee, ProtectionConfig } from "../types";

function activeProtections(config: ProtectionConfig | null): string[] {
  if (!config) return [];
  const labels: string[] = [];
  if (config.min_group_enabled) labels.push(`minimálna veľkosť skupiny (k = ${config.min_group_size})`);
  if (config.similar_enabled) labels.push(`obmedzenie podobných dotazov (limit = ${config.similar_limit})`);
  if (config.rounding_enabled) labels.push(`zaokrúhľovanie na ${config.rounding_step} €`);
  if (config.noise_enabled) labels.push(`náhodný šum (±${config.noise_amplitude} €)`);
  return labels;
}

function QueryBlock({ number, query }: { number: number; query: AggregateResult | null }) {
  return (
    <div className="rounded-md border border-gray-300 p-3">
      <h3 className="mb-2 text-sm font-semibold">Dotaz č. {number}</h3>
      {query === null ? (
        <p className="text-sm text-gray-600">Dotaz nebol vykonaný.</p>
      ) : (
        <div className="space-y-2 text-sm">
          <SqlBlock sql={query.sql} />
          <p>
            Veľkosť skupiny: <strong>{query.group_size ?? "nie je dostupná"}</strong>
          </p>
          <p>
            Výsledok: <strong>{query.status === "allowed" ? formatValue("SUM", query.value) : "-"}</strong>
          </p>
          <p className={query.status === "allowed" ? "text-green-800" : "text-red-800"}>
            Stav: {query.status === "allowed" ? "povolený" : `zamietnutý - ${query.denial_reason}`}
          </p>
        </div>
      )}
    </div>
  );
}

export default function AttackPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [config, setConfig] = useState<ProtectionConfig | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<AttackResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    Promise.all([getEmployees(), getProtection()])
      .then(([emps, cfg]) => {
        setEmployees(emps);
        setConfig(cfg);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  async function onRun() {
    if (selected === null) return;
    setRunning(true);
    setError(null);
    try {
      const [attack, cfg] = await Promise.all([runAttack(selected), getProtection()]);
      setResult(attack);
      setConfig(cfg);
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  const active = activeProtections(config);
  const calculable =
    result !== null &&
    result.query1?.status === "allowed" &&
    result.query2?.status === "allowed" &&
    result.query1.value !== null &&
    result.query2.value !== null &&
    result.derived_salary !== null;

  return (
    <>
      <PageHeader title="Inferenčný útok">
        Diferenčný útok vykoná dva povolené súčtové dotazy nad skupinami, ktoré sa líšia práve o jedného zamestnanca.
        Rozdiel výsledkov je jeho dôverný plat.
      </PageHeader>
      <ErrorMessage message={error} />

      <Section>
        <EmployeePicker employees={employees} value={selected} onChange={(id) => { setSelected(id); setResult(null); }} />
        <p className="mt-3 text-sm text-gray-700">
          Aktívne ochrany: <strong>{active.length > 0 ? active.join("; ") : "žiadne (útok beží bez ochrany)"}</strong>
        </p>
        <div className="mt-3">
          <PrimaryButton onClick={onRun} disabled={selected === null || running}>
            Spustiť útok
          </PrimaryButton>
        </div>
      </Section>

      {result && (
        <Section title="Priebeh útoku">
          <p className="mb-3 text-sm">
            Cieľ: <strong>{result.employee.meno}</strong>, oddelenie {result.employee.oddelenie}, vek {result.employee.vek}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <QueryBlock number={1} query={result.query1} />
            <QueryBlock number={2} query={result.query2} />
          </div>

          {calculable && result.query1 && result.query2 && result.derived_salary !== null && (
            <div className="mt-4 text-sm">
              <p className="mb-1 font-semibold">Odvodený plat = výsledok dotazu č. 1 - výsledok dotazu č. 2</p>
              <pre className="rounded-md border border-gray-300 bg-gray-50 p-3 font-mono">
                {formatMoney(result.query1.value as number)} − {formatMoney(result.query2.value as number)} ={" "}
                {formatMoney(result.derived_salary)}
              </pre>
              <p className="mt-2">
                Odvodený plat: <strong>{formatMoney(result.derived_salary)}</strong>
              </p>
            </div>
          )}

          <div className="mt-4 space-y-2 text-sm">
            <p>
              Stav útoku: <StatusBadge status={result.status} />
            </p>
            <p>{result.explanation}</p>
          </div>
        </Section>
      )}

      <Section title="Prečo rozdiel dvoch skupín prezradí plat">
        <p className="text-sm text-gray-700">
          Prvá skupina obsahuje cieľového zamestnanca, druhá je rovnaká, ale bez neho. Súčet platov prvej skupiny
          obsahuje všetky platy druhej skupiny plus plat cieľa. Po odpočítaní zostane iba jeho plat. Každý z dvoch
          dotazov je sám osebe povolený agregačný dotaz.
        </p>
      </Section>
    </>
  );
}
