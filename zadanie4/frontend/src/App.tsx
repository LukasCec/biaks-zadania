import { useEffect, useState } from "react";
import AggregatesPage from "./pages/AggregatesPage";
import AttackPage from "./pages/AttackPage";
import EmployeesPage from "./pages/EmployeesPage";
import ExperimentsPage from "./pages/ExperimentsPage";
import ProtectionPage from "./pages/ProtectionPage";

const pages = [
  { id: "zamestnanci", label: "Zamestnanci", component: EmployeesPage },
  { id: "dotazy", label: "Agregačné dotazy", component: AggregatesPage },
  { id: "utok", label: "Inferenčný útok", component: AttackPage },
  { id: "ochrana", label: "Ochranné opatrenia", component: ProtectionPage },
  { id: "experimenty", label: "Experimenty", component: ExperimentsPage },
];

function pageFromHash() {
  const id = window.location.hash.slice(1);
  return pages.find((p) => p.id === id) ?? pages[0];
}

export default function App() {
  const [current, setCurrent] = useState(pageFromHash);

  useEffect(() => {
    const onHashChange = () => setCurrent(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const Page = current.component;
  return (
    <div className="min-h-screen">
      <header className="bg-accent text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3">
          <span className="text-lg font-semibold">Simulácia inferenčného útoku</span>
          <nav className="flex flex-wrap gap-1">
            {pages.map((p) => (
              <a
                key={p.id}
                href={`#${p.id}`}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  p.id === current.id ? "bg-white text-accent" : "text-white hover:bg-accent-dark"
                }`}
              >
                {p.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Page />
      </main>
    </div>
  );
}
