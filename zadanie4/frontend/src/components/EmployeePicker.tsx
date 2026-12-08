import type { Employee } from "../types";
import { inputClass } from "./ui";

interface Props {
  employees: Employee[];
  value: number | null;
  onChange: (id: number | null) => void;
}

export default function EmployeePicker({ employees, value, onChange }: Props) {
  const selected = employees.find((e) => e.id === value) ?? null;
  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Cieľový zamestnanec
        <select
          className={`${inputClass} min-w-64`}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        >
          <option value="">Vyberte zamestnanca</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.meno} ({e.oddelenie}, {e.vek} rokov)
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <p className="pb-1.5 text-sm text-gray-700">
          Verejné atribúty: oddelenie <strong>{selected.oddelenie}</strong>, vek <strong>{selected.vek}</strong>
        </p>
      )}
    </div>
  );
}
