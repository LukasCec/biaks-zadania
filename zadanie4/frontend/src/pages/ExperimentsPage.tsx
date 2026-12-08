import { useCallback, useEffect, useState } from "react";
import { getEmployees, getExperiments, runComparison } from "../api/client";
import EmployeePicker from "../components/EmployeePicker";
import { formatDateTime, formatMoney, queryOutcomeLabel } from "../components/format";
import {
  ErrorMessage,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  Section,
  StatusBadge,
  TableWrapper,
  tdClass,
  thClass,
} from "../components/ui";
import type { AttackStatus, CompareMode, CompareResult, Employee, ExperimentRecord, ScenarioResult } from "../types";

const rowClass: Record<AttackStatus, string> = {
  success: "bg-red-50",
  inaccurate: "bg-orange-50",
  blocked: "bg-green-50",
  not_isolable: "bg-gray-100",
};

function ResultsTable({ rows, showEmployee }: { rows: (ScenarioResult & Partial<ExperimentRecord>)[]; showEmployee?: boolean }) {
  return (
    <TableWrapper>
      <table className="w-full min-w-240 border-collapse text-sm">
        <thead>
          <tr>
            {showEmployee && <th className={thClass}>Čas / zamestnanec</th>}
            <th className={thClass}>Scenár</th>
            <th className={thClass}>Použitá ochrana a parametre</th>
            <th className={thClass}>Dotaz č. 1</th>
            <th className={thClass}>Dotaz č. 2</th>
            <th className={thClass}>Odvodený plat</th>
            <th className={thClass}>Výsledný stav</th>
            <th className={thClass}>Vysvetlenie</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className={rowClass[r.status]}>
              {showEmployee && (
                <td className={tdClass}>
                  {r.created_at && formatDateTime(r.created_at)}
                  <div className="text-xs text-gray-600">{r.employee?.meno}</div>
                </td>
              )}
              <td className={`${tdClass} font-medium`}>{r.scenario}</td>
              <td className={tdClass}>{r.active.length > 0 ? r.active.join("; ") : "žiadna"}</td>
              <td className={tdClass}>{queryOutcomeLabel[r.query1_status]}</td>
              <td className={tdClass}>{queryOutcomeLabel[r.query2_status]}</td>
              <td className={tdClass}>{r.derived_salary === null ? "-" : formatMoney(r.derived_salary)}</td>
              <td className={tdClass}>
                <StatusBadge status={r.status} />
              </td>
              <td className={`${tdClass} max-w-md`}>{r.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrapper>
  );
}

export default function ExperimentsPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [latest, setLatest] = useState<CompareResult | null>(null);
  const [history, setHistory] = useState<ExperimentRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [lastMode, setLastMode] = useState<CompareMode | null>(null);

  const loadHistory = useCallback(() => {
    getExperiments()
      .then(setHistory)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    getEmployees()
      .then(setEmployees)
      .catch((e: Error) => setError(e.message));
    loadHistory();
  }, [loadHistory]);

  async function run(mode: CompareMode) {
    if (selected === null) return;
    setRunning(true);
    setError(null);
    setLastMode(mode);
    try {
      setLatest(await runComparison(selected, mode));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
      loadHistory();
    }
  }

  const noSelection = selected === null || running;

  return (
    <>
      <PageHeader title="Experimenty">
        Rovnaký útok na rovnakého zamestnanca sa zopakuje v niekoľkých scenároch. Každý scenár má vlastnú izolovanú
        históriu dotazov a dotazy sa reálne vykonávajú nad databázou.
      </PageHeader>
      <ErrorMessage message={error} />

      <Section>
        <EmployeePicker employees={employees} value={selected} onChange={setSelected} />
        <div className="mt-3 flex flex-wrap gap-3">
          <PrimaryButton onClick={() => run("current")} disabled={noSelection}>
            Porovnať: bez ochrany a aktuálna konfigurácia
          </PrimaryButton>
          <PrimaryButton onClick={() => run("all")} disabled={noSelection}>
            Porovnať všetky ochranné mechanizmy
          </PrimaryButton>
          {latest && lastMode && (
            <SecondaryButton onClick={() => run(lastMode)} disabled={noSelection}>
              Zopakovať experiment
            </SecondaryButton>
          )}
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Farby: červená - útok úspešný, oranžová - nepresný odhad, zelená - útok zablokovaný, sivá - útok nebolo možné
          vykonať. Pri náhodnom šume sa výsledky pri opakovaní môžu líšiť.
        </p>
      </Section>

      {latest && (
        <Section title={`Výsledky: ${latest.employee.meno} (${latest.employee.oddelenie}, ${latest.employee.vek} rokov)`}>
          <ResultsTable rows={latest.scenarios} />
        </Section>
      )}

      <Section title="Efektivita ochranných mechanizmov">
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
          <li>
            <strong>Minimálna veľkosť skupiny</strong> zablokuje útok iba tam, kde je aspoň jedna zo skupín menšia než
            limit (malé oddelenia). Medzi dostatočne veľkými skupinami útok prejde.
          </li>
          <li>
            <strong>Obmedzenie podobných dotazov</strong> zastaví konkrétny diferenčný útok, lebo druhá skupina sa líši
            od prvej o jedného zamestnanca. Rozloženie rozdielu do viacerých dotazov nezachytí.
          </li>
          <li>
            <strong>Zaokrúhľovanie</strong> robí odhad nepresným. Rozdiel zaokrúhlených súčtov sa však môže náhodou
            rovnať skutočnému platu.
          </li>
          <li>
            <strong>Náhodný šum</strong> znepresňuje odhad pri jednom pokuse; pri opakovaných dotazoch sa dá
            priemerovaním čiastočne odstrániť. Nie je to formálna diferenciálna súkromnosť.
          </li>
          <li>
            Žiadny z jednoduchých mechanizmov neposkytuje úplnú garanciu súkromia; blokovanie jedného útoku nedokazuje,
            že je databáza bezpečná.
          </li>
        </ul>
      </Section>

      <Section title="História experimentov">
        {history.length === 0 ? (
          <p className="text-sm text-gray-600">Zatiaľ nebol vykonaný žiadny experiment.</p>
        ) : (
          <ResultsTable rows={history} showEmployee />
        )}
      </Section>
    </>
  );
}
