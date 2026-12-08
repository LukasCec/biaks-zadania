import { FormEvent, ReactNode, useEffect, useState } from "react";
import { getProtection, saveProtection } from "../api/client";
import { ErrorMessage, PageHeader, PrimaryButton, Section, inputClass } from "../components/ui";
import type { ProtectionConfig } from "../types";

const STEPS = [100, 250, 500, 1000];

function Mechanism({
  title,
  enabled,
  onToggle,
  principle,
  limitation,
  children,
}: {
  title: string;
  enabled: boolean;
  onToggle: (value: boolean) => void;
  principle: string;
  limitation: string;
  children: ReactNode;
}) {
  return (
    <Section>
      <label className="flex items-center gap-2 text-base font-semibold">
        <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} className="h-4 w-4" />
        {title}
      </label>
      <div className="mt-3 flex flex-wrap gap-4">{children}</div>
      <p className="mt-3 text-sm text-gray-700">
        <strong>Princíp:</strong> {principle}
      </p>
      <p className="mt-1 text-sm text-gray-700">
        <strong>Obmedzenie:</strong> {limitation}
      </p>
    </Section>
  );
}

export default function ProtectionPage() {
  const [config, setConfig] = useState<ProtectionConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getProtection()
      .then(setConfig)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (!config) {
    return (
      <>
        <PageHeader title="Ochranné opatrenia" />
        <ErrorMessage message={error} />
      </>
    );
  }

  function update(change: Partial<ProtectionConfig>) {
    setConfig({ ...(config as ProtectionConfig), ...change });
    setMessage(null);
  }

  function numberField(label: string, value: number, min: number, max: number, onChange: (v: number) => void) {
    return (
      <label className="flex flex-col gap-1 text-sm font-medium">
        {label}
        <input
          type="number"
          className={`${inputClass} w-32`}
          min={min}
          max={max}
          step={1}
          value={Number.isNaN(value) ? "" : value}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        />
      </label>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const c = config as ProtectionConfig;
    const checks: [number, number, number, string][] = [
      [c.min_group_size, 2, 20, "Minimálna veľkosť skupiny musí byť celé číslo 2 až 20."],
      [c.similar_limit, 1, 5, "Limit rozdielu musí byť celé číslo 1 až 5."],
      [c.noise_amplitude, 1, 5000, "Veľkosť šumu musí byť celé číslo 1 až 5000."],
    ];
    for (const [value, min, max, text] of checks) {
      if (!Number.isInteger(value) || value < min || value > max) {
        setError(text);
        return;
      }
    }
    setSaving(true);
    try {
      setConfig(await saveProtection(c));
      setMessage("Nastavenia boli uložené.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Ochranné opatrenia">
        Doplnkové ochrany proti inferenčnému útoku. Predvolene sú vypnuté. Priamy prístup k platom je zakázaný vždy,
        nezávisle od týchto nastavení. Zmena nastavení je lokálne vzdelávacie riadenie experimentu, nie oprávnenie
        používateľa v produkčnom systéme.
      </PageHeader>
      <ErrorMessage message={error} />
      <form onSubmit={onSubmit}>
        <Mechanism
          title="Minimálna veľkosť skupiny"
          enabled={config.min_group_enabled}
          onToggle={(v) => update({ min_group_enabled: v })}
          principle="Dotaz je povolený, iba ak sa týka aspoň zadaného počtu zamestnancov. Platí aj pre COUNT."
          limitation="Skupiny s 10 a 9 zamestnancami prejdú obe, rozdiel stále prezradí plat jedného z nich."
        >
          {numberField("Minimálny počet (2 až 20)", config.min_group_size, 2, 20, (v) => update({ min_group_size: v }))}
        </Mechanism>

        <Mechanism
          title="Obmedzenie podobných dotazov"
          enabled={config.similar_enabled}
          onToggle={(v) => update({ similar_enabled: v })}
          principle="Porovnáva sa množina zamestnancov nového dotazu s množinami predchádzajúcich povolených dotazov. Ak sa líšia o 1 až limit záznamov, dotaz sa zamietne. Rovnaká množina je povolená."
          limitation="Zjednodušená ochrana: nezachytí všetky viacdotazové útoky (napr. rozdiel rozložený medzi viac dotazov)."
        >
          {numberField("Limit rozdielu (1 až 5)", config.similar_limit, 1, 5, (v) => update({ similar_limit: v }))}
        </Mechanism>

        <Mechanism
          title="Zaokrúhľovanie výsledkov"
          enabled={config.rounding_enabled}
          onToggle={(v) => update({ rounding_enabled: v })}
          principle="Súčty a priemery sa zaokrúhľujú na najbližší násobok zvolenej hodnoty (polovica nahor). COUNT sa nezaokrúhľuje."
          limitation="Odvodený plat je nepresný, ale rozdiel zaokrúhlených hodnôt sa môže náhodou rovnať skutočnému platu."
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            Zaokrúhliť na násobky
            <select
              className={inputClass}
              value={config.rounding_step}
              onChange={(e) => update({ rounding_step: Number(e.target.value) })}
            >
              {STEPS.map((s) => (
                <option key={s} value={s}>
                  {s} €
                </option>
              ))}
            </select>
          </label>
        </Mechanism>

        <Mechanism
          title="Náhodný šum"
          enabled={config.noise_enabled}
          onToggle={(v) => update({ noise_enabled: v })}
          principle="K súčtom a priemerom sa pripočíta náhodná hodnota z intervalu od −N do +N. COUNT zostáva presný."
          limitation="Nezávislý šum sa pri opakovaných dotazoch dá čiastočne eliminovať priemerovaním. Nejde o formálnu diferenciálnu súkromnosť."
        >
          {numberField("Veľkosť šumu N v € (1 až 5000)", config.noise_amplitude, 1, 5000, (v) => update({ noise_amplitude: v }))}
        </Mechanism>

        <div className="flex items-center gap-4">
          <PrimaryButton type="submit" disabled={saving}>
            Uložiť nastavenia
          </PrimaryButton>
          {message && <span className="text-sm text-green-800">{message}</span>}
        </div>
      </form>
    </>
  );
}
