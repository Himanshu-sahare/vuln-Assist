/* Reports.jsx - all findings that have a generated report, with quick export. */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FileText, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { SeverityBadge, VerdictBadge } from "@/components/common";

// Download an exported report as a blob (keeps the Authorization header).
export async function downloadReport(findingId, format) {
  const res = await api.get(`/findings/${findingId}/report/export`, { params: { format }, responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${findingId}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api.get("/findings").then((r) => setItems(r.data.filter((f) => f.report))).catch((e) => toast.error(errText(e)));
  }, []);

  const exportAs = async (id, fmt) => {
    try { await downloadReport(id, fmt); } catch (e) { toast.error(errText(e)); }
  };

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div>
        <h1 className="font-display text-3xl font-bold flex items-center gap-2"><FileText className="h-7 w-7" /> Reports</h1>
        <p className="text-neutral-500 mt-1">Every finding with a generated report. Export in one click.</p>
      </div>

      {!items ? (
        <div className="grid place-items-center h-48 text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center text-neutral-500">
          No reports yet. Analyze a finding and generate a report to see it here.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((f, i) => (
            <motion.div key={f.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.04 }}
              className="rounded-xl border border-neutral-200 bg-white p-5 flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-neutral-400">{f.finding_id}</span>
                  <SeverityBadge severity={f.report.severity} />
                  <VerdictBadge verdict={f.analysis?.verdict} />
                </div>
                <Link to={`/app/findings/${f.finding_id}`} className="font-display font-semibold link-underline w-fit block truncate">
                  {f.report.title}
                </Link>
                <div className="text-sm text-neutral-500 truncate">{f.report.affected_asset || f.target}</div>
              </div>
              <div className="flex gap-2">
                {["md", "pdf", "txt", "json"].map((fmt) => (
                  <Button key={fmt} variant="outline" size="sm" onClick={() => exportAs(f.finding_id, fmt)}
                    data-testid={`report-export-${fmt}-btn-${f.finding_id}`}
                    className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-1.5 uppercase text-xs">
                    <Download className="h-3.5 w-3.5" /> {fmt}
                  </Button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
