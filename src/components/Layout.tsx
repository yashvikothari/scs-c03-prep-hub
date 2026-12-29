import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Download, Keyboard, LayoutDashboard, Library, ListChecks, Moon, RotateCcw, Scale, ShieldAlert, Sun, Upload } from "lucide-react";
import { cx } from "../lib/format";
import { useProgress } from "../state/progress";
import { useTheme } from "../state/theme";
import { Modal } from "./ui";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/simulator", label: "Simulator", icon: ShieldAlert, end: false },
  { to: "/flashcards", label: "Flashcards", icon: Library, end: false },
  { to: "/mcq", label: "MCQ", icon: ListChecks, end: false },
  { to: "/lab", label: "Policy & Traps", icon: Scale, end: false },
];

export function Layout() {
  const { theme, toggle } = useTheme();
  const { store, importProgress, resetOpen, openReset, closeReset, reset } = useProgress();
  const [helpOpen, setHelpOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importCandidate, setImportCandidate] = useState<unknown>(null);
  const [importError, setImportError] = useState("");
  const [importDone, setImportDone] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function exportProgress() {
    const payload = {
      format: "scs-c03-prep-hub-progress",
      version: 1,
      exportedAt: new Date().toISOString(),
      progress: store,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `scs-c03-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function readImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportCandidate(null);
    setImportDone(false);
    setImportOpen(true);
    if (file.size > 5 * 1024 * 1024) {
      setImportError("That file is larger than 5 MB. Choose a progress export from this app.");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      setImportCandidate(parsed);
      setImportError("");
    } catch {
      setImportError("The selected file is not valid JSON.");
    }
  }

  function confirmImport() {
    if (!importProgress(importCandidate)) {
      setImportError("This JSON is not a compatible SCS-C03 progress export.");
      return;
    }
    setImportDone(true);
    setImportCandidate(null);
  }

  function closeImport() {
    setImportOpen(false);
    setImportCandidate(null);
    setImportError("");
    setImportDone(false);
  }

  return (
    <div className="min-h-screen">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-aws-orange focus:px-3 focus:py-2 focus:text-ink-950"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur dark:border-white/10 dark:bg-ink-950/80">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-3">
          <NavLink to="/" className="mr-2 flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-aws-orange font-mono text-[10px] text-ink-950">SCS</span>
            <span className="hidden sm:inline">Prep Hub</span>
          </NavLink>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cx(
                      "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                      isActive
                        ? "bg-aws-orange text-ink-950"
                        : "text-slate-600 hover:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-white/10",
                    )
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {link.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className="btn-ghost" onClick={() => setHelpOpen(true)} aria-label="Keyboard shortcuts">
              <Keyboard className="h-4 w-4" />
              <span className="hidden md:inline">Shortcuts</span>
            </button>
            <button type="button" className="btn-ghost" onClick={toggle} aria-label="Toggle color theme">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden md:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <button type="button" className="btn-ghost" onClick={exportProgress} aria-label="Export progress as JSON">
              <Download className="h-4 w-4" />
              <span className="hidden xl:inline">Export Progress</span>
            </button>
            <button type="button" className="btn-ghost" onClick={() => importInput.current?.click()} aria-label="Import progress from JSON">
              <Upload className="h-4 w-4" />
              <span className="hidden xl:inline">Import Progress</span>
            </button>
            <input ref={importInput} type="file" accept="application/json,.json" className="sr-only" onChange={readImport} />
            <button type="button" className="btn-ghost" onClick={openReset}>
              <RotateCcw className="h-4 w-4" />
              <span className="hidden md:inline">Reset Progress</span>
            </button>
          </div>
        </div>
      </header>
      <main id="content" className="mx-auto max-w-[1440px] px-4 py-6">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-xs text-slate-500 dark:text-slate-400">
        Synthetic scenarios only. Account IDs are fictitious; public addresses use RFC 5737 test ranges, and private VPC examples use RFC 1918 space. Not affiliated with Amazon Web Services.
      </footer>
      <Modal open={helpOpen} title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <li>
            <span className="kbd">?</span> Open this list
          </li>
          <li>
            Flashcards: <span className="kbd">Space</span> flip, <span className="kbd">←</span> <span className="kbd">→</span> move,{" "}
            <span className="kbd">M</span> mastered, <span className="kbd">R</span> review again
          </li>
          <li>
            Simulator: <span className="kbd">1</span> <span className="kbd">2</span> <span className="kbd">3</span> choose, <span className="kbd">Enter</span> continue
          </li>
          <li>
            Timed exam: <span className="kbd">F</span> flag for review, <span className="kbd">←</span> <span className="kbd">→</span> change question
          </li>
        </ul>
      </Modal>
      <Modal open={importOpen} title="Import Progress" onClose={closeImport}>
        {importDone ? (
          <>
            <p className="text-sm text-emerald-600 dark:text-emerald-300">
              Progress imported. Readiness, simulator scores, flashcards, MCQs, bookmarks, labs, and forensic drill history are restored.
            </p>
            <div className="mt-5 flex justify-end">
              <button type="button" className="btn-primary" onClick={closeImport}>Done</button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Importing replaces the progress currently stored in this browser. The file is validated before any data is written. Your color theme is not changed.
            </p>
            {importError && <p className="mt-3 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">{importError}</p>}
            {!importError && importCandidate !== null && (
              <p className="mt-3 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                A JSON file is ready. Confirm to validate it and replace this browser's study history only if it matches the app's progress schema.
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={closeImport}>Cancel</button>
              <button type="button" className="btn-primary" disabled={importCandidate === null || Boolean(importError)} onClick={confirmImport}>
                Import and Replace
              </button>
            </div>
          </>
        )}
      </Modal>
      <Modal open={resetOpen} title="Reset Progress" onClose={closeReset}>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This clears simulator scores, flashcard mastery, MCQ accuracy, exam reports, bookmarks, policy-lab and forensics results, and weak-domain history stored in this browser. The theme stays as it is.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={closeReset}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={reset}>
            Reset Progress
          </button>
        </div>
      </Modal>
    </div>
  );
}
