import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx, signed } from "../lib/format";
import type { Grade, Severity } from "../types/content";

export function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4" onMouseDown={onClose}>
      <div
        className="panel w-full max-w-lg p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="modal-title" className="text-lg font-semibold">
          {title}
        </h2>
        <div className="mt-3">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Bar({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
      <div className="h-full rounded-full bg-aws-orange" style={{ width: `${width}%` }} />
    </div>
  );
}

export function Gauge({
  value,
  label,
  kind,
}: {
  value: number;
  label: string;
  kind: "risk" | "compliance" | "readiness";
}) {
  const rounded = Math.round(Math.max(0, Math.min(100, value)));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dash = (rounded / 100) * circumference;
  const color =
    kind === "risk"
      ? rounded >= 70
        ? "#fb7185"
        : rounded >= 40
          ? "#fbbf24"
          : "#34d399"
      : rounded >= 75
        ? "#34d399"
        : rounded >= 45
          ? "#fbbf24"
          : "#fb7185";

  return (
    <div className="relative grid place-items-center">
      <svg width="148" height="148" viewBox="0 0 148 148" role="img" aria-label={`${label} ${rounded}`}>
        <circle cx="74" cy="74" r={radius} fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-white/10" />
        <circle
          cx="74"
          cy="74"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform="rotate(-90 74 74)"
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-mono text-3xl font-semibold">{rounded}</div>
        <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{label}</div>
      </div>
    </div>
  );
}

const severityClass: Record<Severity, string> = {
  CRITICAL: "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300",
  HIGH: "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300",
  MEDIUM: "bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:text-sky-300",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={cx("rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ring-1", severityClass[severity])}>
      {severity}
    </span>
  );
}

const gradeClass: Record<Grade, string> = {
  OPTIMAL: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300",
  PARTIAL: "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300",
  RISKY: "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300",
};

export function GradeBadge({ grade }: { grade: Grade }) {
  return <span className={cx("rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ring-1", gradeClass[grade])}>{grade}</span>;
}

export function ServiceChips({ services }: { services: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {services.map((service) => (
        <span key={service} className="chip">
          {service}
        </span>
      ))}
    </div>
  );
}

export function Delta({ label, value, goodWhen }: { label: string; value: number; goodWhen: "up" | "down" }) {
  const good = value !== 0 && (goodWhen === "down" ? value < 0 : value > 0);
  const bad = value !== 0 && !good;
  return (
    <span className={cx("font-mono text-sm", good && "text-emerald-600 dark:text-emerald-300", bad && "text-rose-600 dark:text-rose-300")}>
      {label} {signed(value)}
    </span>
  );
}

function paint(line: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|\b\d+(?:\.\d+)?\b|#.*$|\/\/.*$/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(line))) {
    if (match.index > last) nodes.push(line.slice(last, match.index));
    const token = match[0];
    let tone = "text-emerald-300";
    if (match[1]) tone = match[2] ? "text-sky-300" : "text-amber-200";
    else if (match[3]) tone = "text-violet-300";
    else if (token.startsWith("#") || token.startsWith("//")) tone = "text-slate-500";
    nodes.push(
      <span key={key} className={tone}>
        {token}
      </span>,
    );
    key += 1;
    last = match.index + token.length;
  }
  if (last < line.length) nodes.push(line.slice(last));
  if (!nodes.length) nodes.push(" ");
  return nodes;
}

export function CodeBlock({
  code,
  selectedLine,
  onPickLine,
}: {
  code: string;
  selectedLine?: number | null;
  onPickLine?: (line: number) => void;
}) {
  return (
    <div className="code-shell">
      {code.split("\n").map((line, index) => {
        const number = index + 1;
        const active = selectedLine === number;
        const className = cx(
          "grid w-full grid-cols-[2.5rem_1fr] gap-3 border-l-2 px-1 text-left",
          active ? "border-aws-orange bg-aws-orange/10" : "border-transparent",
          onPickLine && "hover:bg-white/5",
        );
        const body = (
          <>
            <span className="select-none text-right text-slate-500">{number}</span>
            <span className="min-h-6 whitespace-pre-wrap break-all">{paint(line)}</span>
          </>
        );
        if (onPickLine) {
          return (
            <button key={number} type="button" className={className} onClick={() => onPickLine(number)}>
              {body}
            </button>
          );
        }
        return (
          <div key={number} className={className}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
