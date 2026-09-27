/* Dashboard.jsx - stats overview + recent findings (black & white, animated). */
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FolderKanban, ScanSearch, ShieldCheck, HelpCircle, ShieldX, FileText,
  Plus, Sparkles, ArrowRight, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { VerdictBadge, SeverityBadge, ConfidenceMeter, StatusPill } from "@/components/common";

const ease = [0.16, 1, 0.3, 1];

function StatCard({ icon: Icon, label, value, i }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease, delay: i * 0.05 }}
      className="rounded-xl border border-neutral-200 bg-white p-5 lift" data-testid={`stat-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-neutral-500">{label}</span>
        <Icon className="h-4 w-4 text-neutral-400" />
      </div>
      <div className="font-display text-3xl font-bold">{value}</div>
    </motion.div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const navigate = useNavigate();

  const load = () => api.get("/findings/dashboard/stats").then((r) => setStats(r.data)).catch((e) => toast.error(errText(e)));
  useEffect(() => { load(); }, []);

  const loadDemo = async () => {
    setDemoLoading(true);
    try {
      const { data } = await api.post("/findings/demo/create");
      toast.success("Demo finding created");
      navigate(`/app/findings/${data.finding_id}`);
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setDemoLoading(false);
    }
  };

  if (!stats) return <div className="grid place-items-center h-64 text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  const cards = [
    { icon: FolderKanban, label: "Total Findings", value: stats.total },
    { icon: ScanSearch, label: "Analyzed", value: stats.analyzed },
    { icon: ShieldCheck, label: "Likely Vulnerabilities", value: stats.likely_vulnerability },
    { icon: HelpCircle, label: "Insufficient Evidence", value: stats.insufficient_evidence },
    { icon: ShieldX, label: "Likely Invalid", value: stats.likely_not_vulnerability },
    { icon: FileText, label: "Reports Generated", value: stats.reports_generated },
  ];

  const maxSev = Math.max(1, ...Object.values(stats.severity_distribution));

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Dashboard</h1>
          <p className="text-neutral-500 mt-1">An overview of your security findings.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadDemo} disabled={demoLoading} data-testid="load-demo-btn"
            className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2">
            {demoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Load Demo Finding
          </Button>
          <Button onClick={() => navigate("/app/new")} data-testid="dashboard-new-finding-btn"
            className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
            <Plus className="h-4 w-4" /> New Finding
          </Button>
        </div>
      </div>

      {/* stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map((c, i) => <StatCard key={c.label} {...c} i={i} />)}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* recent findings */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Recent Findings</h2>
            <Link to="/app/findings" className="text-sm text-neutral-500 hover:text-neutral-900 link-underline inline-flex items-center gap-1">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.recent.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-12 text-center">
              <ScanSearch className="h-8 w-8 text-neutral-300 mx-auto mb-3" />
              <p className="text-neutral-500 mb-4">No findings yet. Create your first one or load the demo.</p>
              <Button onClick={() => navigate("/app/new")} className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
                <Plus className="h-4 w-4" /> New Finding
              </Button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {stats.recent.map((f, i) => (
                <motion.div key={f.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease, delay: i * 0.06 }}>
                  <Link to={`/app/findings/${f.finding_id}`} data-testid={`finding-card-${f.finding_id}`}
                    className="block rounded-xl border border-neutral-200 bg-white p-5 lift">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs text-neutral-400">{f.finding_id}</span>
                      <StatusPill status={f.status} />
                    </div>
                    <div className="text-sm text-neutral-500 truncate mb-1">{f.target}</div>
                    <div className="font-display font-semibold mb-3 truncate">
                      {f.analysis?.classification?.primary || "Not analyzed yet"}
                    </div>
                    {f.analysis && (
                      <>
                        <div className="flex flex-wrap gap-2 mb-3">
                          <VerdictBadge verdict={f.analysis.verdict} />
                          <SeverityBadge severity={f.analysis.cvss?.severity} />
                        </div>
                        <ConfidenceMeter value={f.analysis.confidence || 0} testid={`confidence-${f.finding_id}`} />
                      </>
                    )}
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* severity distribution */}
        <div className="rounded-xl border border-neutral-200 bg-white p-6 h-fit">
          <h2 className="font-display text-xl font-semibold mb-1">Severity Distribution</h2>
          <p className="text-sm text-neutral-500 mb-6">Across analyzed findings.</p>
          <div className="space-y-4">
            {Object.entries(stats.severity_distribution).map(([sev, count]) => (
              <div key={sev}>
                <div className="flex items-center justify-between mb-1.5 text-sm">
                  <span className="text-neutral-600">{sev}</span>
                  <span className="font-mono text-neutral-900">{count}</span>
                </div>
                <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                  <motion.div className="h-full rounded-full bg-neutral-900" initial={{ width: 0 }}
                    animate={{ width: `${(count / maxSev) * 100}%` }} transition={{ duration: 0.8, ease }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
