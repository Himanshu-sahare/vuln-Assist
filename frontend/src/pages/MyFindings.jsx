/* MyFindings.jsx - searchable, filterable list of the user's findings. */
import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Search, Loader2, FolderSearch } from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VerdictBadge, SeverityBadge, ConfidenceMeter, StatusPill } from "@/components/common";

const ANY = "any";

export default function MyFindings() {
  const [items, setItems] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ANY);
  const [verdict, setVerdict] = useState(ANY);
  const [severity, setSeverity] = useState(ANY);

  const load = useCallback(() => {
    const params = {};
    if (search) params.search = search;
    if (status !== ANY) params.status = status;
    if (verdict !== ANY) params.verdict = verdict;
    if (severity !== ANY) params.severity = severity;
    api.get("/findings", { params }).then((r) => setItems(r.data)).catch((e) => toast.error(errText(e)));
  }, [search, status, verdict, severity]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  return (
    <div className="space-y-6" data-testid="my-findings-page">
      <div>
        <h1 className="font-display text-3xl font-bold">My Findings</h1>
        <p className="text-neutral-500 mt-1">Search and filter your private findings.</p>
      </div>

      {/* filters */}
      <div className="rounded-xl border border-neutral-200 bg-white p-4 grid gap-3 md:grid-cols-4">
        <div className="relative md:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search target, text, ID…"
            data-testid="findings-search-input" className="pl-9 h-10" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-10" data-testid="filter-status"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="processing">Analyzing</SelectItem>
            <SelectItem value="analyzed">Analyzed</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={verdict} onValueChange={setVerdict}>
          <SelectTrigger className="h-10" data-testid="filter-verdict"><SelectValue placeholder="Verdict" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any verdict</SelectItem>
            <SelectItem value="likely_vulnerability">Likely Vulnerability</SelectItem>
            <SelectItem value="insufficient_evidence">Insufficient Evidence</SelectItem>
            <SelectItem value="likely_not_vulnerability">Likely Not a Vulnerability</SelectItem>
          </SelectContent>
        </Select>
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="h-10" data-testid="filter-severity"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any severity</SelectItem>
            {["Critical", "High", "Medium", "Low", "Informational"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {!items ? (
        <div className="grid place-items-center h-48 text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
          <FolderSearch className="h-8 w-8 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No findings match your filters.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((f, i) => (
            <motion.div key={f.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.04 }}>
              <Link to={`/app/findings/${f.finding_id}`} data-testid={`finding-item-${f.finding_id}`}
                className="block rounded-xl border border-neutral-200 bg-white p-5 lift h-full">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs text-neutral-400">{f.finding_id}</span>
                  <StatusPill status={f.status} />
                </div>
                <div className="text-sm text-neutral-500 truncate mb-1">{f.target}</div>
                <div className="font-display font-semibold mb-3 truncate">{f.analysis?.classification?.primary || "Not analyzed yet"}</div>
                {f.analysis && (
                  <>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <VerdictBadge verdict={f.analysis.verdict} />
                      <SeverityBadge severity={f.analysis.cvss?.severity} />
                    </div>
                    <ConfidenceMeter value={f.analysis.confidence || 0} testid={`list-confidence-${f.finding_id}`} />
                  </>
                )}
                <div className="mt-3 text-xs text-neutral-400">{(f.created_at || "").slice(0, 10)} · {f.report ? "Report ready" : "No report"}</div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
