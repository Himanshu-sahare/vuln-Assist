/*
  common.jsx - shared building blocks (monochrome black & white theme).
  Status meaning is conveyed through fill weight + icons rather than colour.
*/
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ShieldCheck, AlertTriangle, ShieldX, HelpCircle } from "lucide-react";

// verdict -> monochrome style + label
export const VERDICTS = {
  likely_vulnerability: {
    label: "Likely Vulnerability",
    icon: ShieldCheck,
    cls: "bg-neutral-900 text-white border-neutral-900",
  },
  insufficient_evidence: {
    label: "Insufficient Evidence",
    icon: HelpCircle,
    cls: "bg-white text-neutral-900 border-neutral-900",
  },
  likely_not_vulnerability: {
    label: "Likely Not a Vulnerability",
    icon: ShieldX,
    cls: "bg-neutral-100 text-neutral-500 border-neutral-300",
  },
};

// severity -> grayscale ramp (darkest = most severe)
export const SEVERITY = {
  Critical: "bg-neutral-900 text-white border-neutral-900",
  High: "bg-neutral-700 text-white border-neutral-700",
  Medium: "bg-neutral-200 text-neutral-900 border-neutral-400",
  Low: "bg-neutral-100 text-neutral-600 border-neutral-300",
  Informational: "bg-white text-neutral-500 border-neutral-300",
  Unknown: "bg-white text-neutral-500 border-neutral-300",
};

export function VerdictBadge({ verdict, className = "" }) {
  const v = VERDICTS[verdict];
  if (!v) return null;
  const Icon = v.icon;
  return (
    <span
      data-testid={`status-badge-${verdict.replace(/_/g, "-")}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${v.cls} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" /> {v.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  if (!severity) return null;
  const cls = SEVERITY[severity] || SEVERITY.Unknown;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      <AlertTriangle className="h-3 w-3" /> {severity}
    </span>
  );
}

export function ConfidenceMeter({ value = 0, testid = "confidence-score-meter" }) {
  return (
    <div data-testid={testid} className="w-full">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-neutral-500">AI Confidence</span>
        <span className="text-sm font-semibold font-mono text-neutral-900">{value}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-neutral-200 overflow-hidden">
        <div className="h-full rounded-full bg-neutral-900 transition-all duration-700" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function Markdown({ children }) {
  return (
    <div className="prose-cyber">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children || ""}</ReactMarkdown>
    </div>
  );
}

export function StatusPill({ status }) {
  const map = {
    draft: "Draft",
    processing: "Analyzing…",
    analyzed: "Analyzed",
    failed: "Failed",
  };
  const filled = status === "analyzed" || status === "processing";
  return (
    <span
      className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
        filled ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-500 border-neutral-300"
      }`}
    >
      {map[status] || "Draft"}
    </span>
  );
}
