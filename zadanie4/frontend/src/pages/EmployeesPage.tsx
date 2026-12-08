import { useEffect, useMemo, useState } from "react";
import { getDepartments, getEmployees } from "../api/client";
import { ErrorMessage, PageHeader, Section, TableWrapper, inputClass, tdClass, thClass } from "../components/ui";
import type { Employee } from "../types";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getEmployees(), getDepartments()])
      .then(([emps, deps]) => {
        setEmployees(emps);
        setDepartments(deps);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return employees.filter(
      (e) => (department === "" || e.oddelenie === department) && e.meno.toLowerCase().includes(needle),
    );
  }, [employees, search, department]);

  return (
    <>
      <PageHeader title="Zamestnanci">
        Plat zamestnanca je dôverný údaj. Používateľ má prístup iba k povoleným agregovaným štatistikám.
      </PageHeader>
      <ErrorMessage message={error} />
      <Section>
        <div className="mb-3 flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Hľadať podľa mena
            <input className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} />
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
          <p className="pb-1.5 text-sm text-gray-700">
            Zobrazených zamestnancov: <strong>{visible.length}</strong>
          </p>
        </div>
        <TableWrapper>
          <table className="w-full min-w-96 border-collapse text-sm">
            <thead>
              <tr>
                <th className={thClass}>ID</th>
                <th className={thClass}>Meno a priezvisko</th>
                <th className={thClass}>Oddelenie</th>
                <th className={thClass}>Vek</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((e) => (
                <tr key={e.id}>
                  <td className={tdClass}>{e.id}</td>
                  <td className={tdClass}>{e.meno}</td>
                  <td className={tdClass}>{e.oddelenie}</td>
                  <td className={tdClass}>{e.vek}</td>
                </tr>
              ))}
              {!loading && visible.length === 0 && (
                <tr>
                  <td className={tdClass} colSpan={4}>
                    Žiadny zamestnanec nezodpovedá filtru.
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
