/*
  FindingDetail.jsx - the workspace for a single finding.
  Tabs: Analysis · Report · Assistant · Evidence.
  Polls while the AI pipeline is running, then shows the structured assessment,
  the editable report (with quality check + export), the finding-aware assistant,
  and the uploaded evidence + video timeline.
*/
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Loader2, ArrowLeft, Trash2, ScanSearch, ShieldAlert, CheckCircle2, XCircle,
  KeyRound, Sparkles, FileText, Download, RefreshCw, Save, ClipboardCheck, Film,
  Lightbulb, Code2, Layers, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { VerdictBadge, SeverityBadge, ConfidenceMeter, StatusPill, Markdown } from "@/components/common";
import ChatPanel from "@/components/ChatPanel";
import { downloadReport } from "@/pages/Reports";

const Card = ({ title, icon: Icon, children, testid }) => (
  <div className="rounded-xl border border-neutral-200 bg-white p-6" data-testid={testid}>
    {title && <h3 className="font-display font-semibold mb-4 flex items-center gap-2">{Icon && <Icon className="h-4 w-4 text-neutral-500" />} {title}</h3>}
    {children}
  </div>
);

export default function FindingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [f, setF] = useState(null);
  const [tab, setTab] = useState("analysis");

  const load = useCallback(() => api.get(`/findings/${id}`).then((r) => setF(r.data)).catch((e) => toast.error(errText(e))), [id]);
  useEffect(() => { load(); }, [load]);

  // poll while the pipeline is running
  useEffect(() => {
    if (f?.status === "processing") {
      const t = setInterval(load, 3000);
      return () => clearInterval(t);
    }
  }, [f?.status, load]);

  const runAnalyze = async () => {
    try { await api.post(`/findings/${id}/analyze`); toast.success("Analysis started"); load(); }
    catch (e) { toast.error(errText(e)); }
  };
  const del = async () => {
    try { await api.delete(`/findings/${id}`); toast.success("Finding deleted"); navigate("/app/findings"); }
    catch (e) { toast.error(errText(e)); }
  };

  if (!f) return <div className="grid place-items-center h-64 text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6" data-testid="finding-detail-page">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <button onClick={() => navigate("/app/findings")} className="text-sm text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1 mb-2">
            <ArrowLeft className="h-4 w-4" /> All findings
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-sm text-neutral-400">{f.finding_id}</span>
            <StatusPill status={f.status} />
          </div>
          <h1 className="font-display text-2xl font-bold mt-1 truncate">{f.analysis?.classification?.primary || "New Finding"}</h1>
          <div className="text-neutral-500 text-sm mt-0.5 break-all">{f.target}</div>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" data-testid="delete-finding-btn" className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2">
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Delete this finding?</AlertDialogTitle>
              <AlertDialogDescription>This permanently removes the finding, its evidence and report.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={del} data-testid="confirm-delete-finding">Delete</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* secret warnings */}
      {f.secret_warnings?.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <KeyRound className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <strong>Potential sensitive credentials detected.</strong> Consider redacting before sharing the report:
            <span className="ml-1 font-mono">{f.secret_warnings.map((w) => w.type).join(", ")}</span>
          </div>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-neutral-100">
          <TabsTrigger value="analysis" data-testid="tab-analysis">Analysis</TabsTrigger>
          <TabsTrigger value="report" data-testid="tab-report">Report</TabsTrigger>
          <TabsTrigger value="assistant" data-testid="tab-assistant">Assistant</TabsTrigger>
          <TabsTrigger value="evidence" data-testid="tab-evidence">Evidence</TabsTrigger>
        </TabsList>

        <TabsContent value="analysis" className="mt-6"><AnalysisTab f={f} onAnalyze={runAnalyze} reload={load} /></TabsContent>
        <TabsContent value="report" className="mt-6"><ReportTab f={f} reload={load} /></TabsContent>
        <TabsContent value="assistant" className="mt-6"><ChatPanel findingId={f.finding_id} compact suggestions={["Explain my finding", "What evidence is missing?", "Why might this be a false positive?", "Improve my reproduction steps", "Explain this in simple language"]} /></TabsContent>
        <TabsContent value="evidence" className="mt-6"><EvidenceTab f={f} /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Analysis tab ---------------- */
function AnalysisTab({ f, onAnalyze, reload }) {
  if (f.status === "draft")
    return (
      <Card>
        <div className="text-center py-8">
          <ScanSearch className="h-8 w-8 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500 mb-4">This finding hasn't been analyzed yet.</p>
          <Button onClick={onAnalyze} data-testid="run-analysis-btn" className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
            <ScanSearch className="h-4 w-4" /> Analyze Finding
          </Button>
        </div>
      </Card>
    );

  if (f.status === "processing") {
    const stages = ["Extracting evidence", "Reading knowledge base", "Classifying vulnerability", "Scoring confidence", "Assessing severity"];
    return (
      <Card>
        <div className="py-6">
          <div className="flex items-center gap-3 mb-6">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-900" />
            <span className="font-display font-semibold">Running the analysis pipeline…</span>
          </div>
          <div className="space-y-3">
            {stages.map((s, i) => (
              <motion.div key={s} initial={{ opacity: 0.3 }} animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }}
                className="flex items-center gap-2 text-sm text-neutral-600">
                <div className="h-1.5 w-1.5 rounded-full bg-neutral-900" /> {s}
              </motion.div>
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (f.status === "failed")
    return (
      <Card>
        <div className="text-center py-8">
          <XCircle className="h-8 w-8 text-red-400 mx-auto mb-3" />
          <p className="text-neutral-600 mb-4">{f.error || "Analysis failed. Please try again."}</p>
          <Button onClick={onAnalyze} className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2"><RefreshCw className="h-4 w-4" /> Retry analysis</Button>
        </div>
      </Card>
    );

  const a = f.analysis || {};
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* summary + verdict */}
        <Card testid="analysis-summary-card">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <VerdictBadge verdict={a.verdict} />
            <SeverityBadge severity={a.cvss?.severity} />
            {a.classification?.is_uncertain && <span className="text-xs text-neutral-500 rounded-full border border-neutral-300 px-2.5 py-1">Assessment, not proof</span>}
          </div>
          <p className="text-neutral-700 leading-relaxed">{a.summary}</p>
          <div className="mt-5"><ConfidenceMeter value={a.confidence || 0} /></div>
          <p className="text-sm text-neutral-500 mt-3">{a.confidence_explanation}</p>
        </Card>

        {/* classification */}
        <Card title="Vulnerability Classification" icon={Layers}>
          <div className="text-lg font-display font-semibold">{a.classification?.primary}</div>
          {a.classification?.alternatives?.length > 0 && (
            <div className="mt-2 text-sm text-neutral-500">Also possible: {a.classification.alternatives.join(", ")}</div>
          )}
        </Card>

        {/* supporting + missing evidence */}
        <div className="grid sm:grid-cols-2 gap-6">
          <Card title="Supporting Evidence" icon={CheckCircle2} testid="supporting-evidence">
            <ul className="space-y-2">
              {(a.supporting_evidence || []).map((e, i) => (
                <li key={i} className="flex gap-2 text-sm text-neutral-700"><CheckCircle2 className="h-4 w-4 text-neutral-900 shrink-0 mt-0.5" /> {e}</li>
              ))}
            </ul>
          </Card>
          <Card title="What Do I Need to Prove This?" icon={ShieldAlert} testid="missing-evidence">
            <ul className="space-y-2">
              {(a.missing_evidence || []).map((e, i) => (
                <li key={i} className="flex gap-2 text-sm text-neutral-700"><AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" /> {e}</li>
              ))}
              {(!a.missing_evidence || a.missing_evidence.length === 0) && <li className="text-sm text-neutral-400">No critical gaps identified.</li>}
            </ul>
          </Card>
        </div>

        {/* dual explanations */}
        <Card title="Explanations">
          <Tabs defaultValue="beginner">
            <TabsList className="bg-neutral-100">
              <TabsTrigger value="beginner" data-testid="explain-beginner"><Lightbulb className="h-3.5 w-3.5 mr-1.5" /> Explain like I'm new to VAPT</TabsTrigger>
              <TabsTrigger value="technical" data-testid="explain-technical"><Code2 className="h-3.5 w-3.5 mr-1.5" /> Technical</TabsTrigger>
            </TabsList>
            <TabsContent value="beginner" className="mt-4 text-neutral-700 leading-relaxed text-sm">{a.beginner_explanation}</TabsContent>
            <TabsContent value="technical" className="mt-4 text-neutral-700 leading-relaxed text-sm">{a.technical_explanation}</TabsContent>
          </Tabs>
        </Card>

        {/* false positives */}
        <Card title="Could this be a false positive?" icon={AlertTriangle}>
          <ul className="space-y-2">
            {(a.false_positives || []).map((e, i) => (
              <li key={i} className="flex gap-2 text-sm text-neutral-700"><span className="text-neutral-400">•</span> {e}</li>
            ))}
          </ul>
        </Card>

        {/* video timeline */}
        {a.video_timeline?.length > 0 && (
          <Card title="Video Evidence Timeline" icon={Film} testid="video-timeline">
            <div className="space-y-3">
              {a.video_timeline.map((t, i) => (
                <div key={i} className="flex items-center gap-4">
                  {t.thumb && <img src={t.thumb} alt="" className="h-14 w-24 object-cover rounded-md border border-neutral-200" />}
                  <div><span className="font-mono text-sm text-neutral-900">{t.timestamp}</span><div className="text-sm text-neutral-600">{t.event}</div></div>
                </div>
              ))}
            </div>
          </Card>
        )}

        <FeedbackCard f={f} reload={reload} />
      </div>

      {/* right column */}
      <div className="space-y-6">
        {/* CVSS */}
        <Card title="Severity (CVSS)" icon={AlertTriangle} testid="cvss-card">
          <div className="flex items-center justify-between mb-3">
            <SeverityBadge severity={a.cvss?.severity} />
            {a.cvss?.base_score != null && <span className="font-mono text-2xl font-bold">{a.cvss.base_score}</span>}
          </div>
          {a.cvss?.vector && <div className="font-mono text-xs bg-neutral-100 border border-neutral-200 rounded-md p-2 break-all mb-3">{a.cvss.vector}</div>}
          <p className="text-sm text-neutral-500 mb-3">{a.cvss?.explanation}</p>
          <div className="space-y-1.5 text-xs">
            {Object.entries(a.cvss?.metrics || {}).map(([k, v]) => v && (
              <div key={k} className="flex justify-between gap-2"><span className="text-neutral-400 capitalize">{k.replace(/_/g, " ")}</span><span className="text-neutral-700 text-right">{v}</span></div>
            ))}
          </div>
          <p className="text-xs text-neutral-400 mt-4">Technical CVSS severity does not automatically equal a bug-bounty program's final rating.</p>
        </Card>

        {/* CWE / OWASP */}
        <Card title="CWE / OWASP Mapping">
          <div className="flex flex-wrap gap-2 mb-3">
            {(a.cwe || []).map((c, i) => (
              <a key={i} href={`https://cwe.mitre.org/data/definitions/${(c.id || "").replace("CWE-", "")}.html`} target="_blank" rel="noreferrer"
                className="rounded-md border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs font-mono hover:border-neutral-900">{c.id} {c.name}</a>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {(a.owasp || []).map((o, i) => <span key={i} className="rounded-md bg-neutral-900 text-white px-2 py-0.5 text-xs">{o}</span>)}
          </div>
          <p className="text-sm text-neutral-500">{a.mapping_note}</p>
        </Card>

        {/* novelty */}
        <Card title="Known Vulnerability / Novelty">
          <div className="font-display font-semibold capitalize mb-1">{(a.novelty?.result || "").replace(/_/g, " ")}</div>
          <p className="text-sm text-neutral-500">{a.novelty?.explanation}</p>
        </Card>

        {/* KB evidence - kept separate from AI inference */}
        {a.kb_matches?.length > 0 && (
          <Card title="Knowledge Base Evidence">
            <p className="text-xs text-neutral-400 mb-3">Trusted references (separate from AI inference).</p>
            <div className="space-y-2">
              {a.kb_matches.map((k, i) => (
                <div key={i} className="text-sm"><span className="font-medium">{k.name}</span> <span className="font-mono text-xs text-neutral-400">{k.cwe}</span></div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ---------------- Feedback ---------------- */
function FeedbackCard({ f, reload }) {
  const [cls, setCls] = useState(f.feedback?.correct_classification || "");
  const submit = async (verdict) => {
    try {
      await api.post(`/findings/${f.finding_id}/feedback`, { verdict, correct_classification: cls || undefined });
      toast.success("Feedback saved — thank you");
      reload();
    } catch (e) { toast.error(errText(e)); }
  };
  return (
    <Card title="Help improve the AI" icon={Sparkles} testid="feedback-card">
      <p className="text-sm text-neutral-500 mb-3">Correct the assessment. Your feedback is stored privately (never auto-used to train models).</p>
      <div className="mb-3">
        <Label className="text-neutral-700 text-sm">Correct classification (optional)</Label>
        <Input value={cls} onChange={(e) => setCls(e.target.value)} placeholder="e.g. Actually a CSRF, not IDOR" className="mt-1.5 h-10" data-testid="feedback-classification-input" />
      </div>
      <div className="flex flex-wrap gap-2">
        {[["report_accepted", "Report Accepted"], ["report_rejected", "Rejected"], ["duplicate", "Duplicate"], ["informative", "Informative"], ["invalid", "Invalid"]].map(([v, label]) => (
          <Button key={v} variant="outline" size="sm" onClick={() => submit(v)} data-testid={`feedback-${v}`}
            className={`rounded-full border-neutral-300 hover:bg-neutral-100 ${f.feedback?.verdict === v ? "bg-neutral-900 text-white border-neutral-900" : ""}`}>{label}</Button>
        ))}
      </div>
    </Card>
  );
}

/* ---------------- Report tab ---------------- */
function ReportTab({ f, reload }) {
  const [report, setReport] = useState(f.report || null);
  const [busy, setBusy] = useState(false);
  const [qc, setQc] = useState(f.quality_check || null);

  useEffect(() => { setReport(f.report || null); setQc(f.quality_check || null); }, [f]);

  if (!f.analysis)
    return <Card><p className="text-neutral-500 text-center py-6">Analyze the finding first to generate a report.</p></Card>;

  const generate = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/findings/${f.finding_id}/report`); setReport(data); toast.success("Report generated"); reload(); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };

  if (!report)
    return (
      <Card>
        <div className="text-center py-8">
          <FileText className="h-8 w-8 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500 mb-4">No report yet.</p>
          <Button onClick={generate} disabled={busy} data-testid="generate-report-btn" className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Generate Report
          </Button>
        </div>
      </Card>
    );

  const set = (k, v) => setReport((r) => ({ ...r, [k]: v }));
  const setLines = (k, v) => setReport((r) => ({ ...r, [k]: v.split("\n").filter((x) => x.trim()) }));

  const save = async () => {
    try { await api.put(`/findings/${f.finding_id}/report`, { report }); toast.success("Report saved"); reload(); }
    catch (e) { toast.error(errText(e)); }
  };
  const runQC = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/findings/${f.finding_id}/report/quality-check`); setQc(data); toast.success("Quality check complete"); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  };
  const exportAs = async (fmt) => { try { await downloadReport(f.finding_id, fmt); } catch (e) { toast.error(errText(e)); } };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="flex items-start gap-3 rounded-xl border border-neutral-900 bg-neutral-900 text-white p-4">
          <ClipboardCheck className="h-5 w-5 shrink-0 mt-0.5" />
          <p className="text-sm"><strong>AI Generated — Human Review Required.</strong> Review and edit every section before exporting or submitting.</p>
        </div>

        <Card testid="report-editor">
          <div className="space-y-4">
            <Field label="Title" value={report.title} onChange={(v) => set("title", v)} testid="report-title" />
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-neutral-700 text-sm">Severity</Label>
                <Select value={report.severity} onValueChange={(v) => set("severity", v)}>
                  <SelectTrigger className="mt-1.5 h-10" data-testid="report-severity"><SelectValue /></SelectTrigger>
                  <SelectContent>{["Critical", "High", "Medium", "Low", "Informational"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Field label="Vulnerability Type" value={report.vuln_type} onChange={(v) => set("vuln_type", v)} testid="report-vuln-type" />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="CWE" value={report.cwe} onChange={(v) => set("cwe", v)} testid="report-cwe" />
              <Field label="Affected Asset" value={report.affected_asset} onChange={(v) => set("affected_asset", v)} testid="report-asset" />
            </div>
            <Field label="Affected Endpoint" value={report.affected_endpoint} onChange={(v) => set("affected_endpoint", v)} testid="report-endpoint" />
            <Area label="Summary" value={report.summary} onChange={(v) => set("summary", v)} testid="report-summary" />
            <Area label="Description" value={report.description} onChange={(v) => set("description", v)} testid="report-description" />
            <Area label="Steps to Reproduce (one per line)" value={(report.steps_to_reproduce || []).join("\n")} onChange={(v) => setLines("steps_to_reproduce", v)} testid="report-steps" rows={4} />
            <div className="grid sm:grid-cols-2 gap-4">
              <Area label="Expected Result" value={report.expected_result} onChange={(v) => set("expected_result", v)} />
              <Area label="Actual Result" value={report.actual_result} onChange={(v) => set("actual_result", v)} />
            </div>
            <Area label="Impact" value={report.impact} onChange={(v) => set("impact", v)} testid="report-impact" />
            <Area label="Evidence" value={report.evidence_refs} onChange={(v) => set("evidence_refs", v)} />
            <Area label="Proof of Concept" value={report.poc} onChange={(v) => set("poc", v)} testid="report-poc" />
            <Area label="Remediation" value={report.remediation} onChange={(v) => set("remediation", v)} testid="report-remediation" />
            <Area label="References (one per line)" value={(report.references || []).join("\n")} onChange={(v) => setLines("references", v)} rows={3} />
          </div>
        </Card>
      </div>

      {/* actions + QC */}
      <div className="space-y-6">
        <Card title="Actions">
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={save} data-testid="report-save-btn" className="rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2 col-span-2"><Save className="h-4 w-4" /> Save</Button>
            <Button onClick={generate} disabled={busy} variant="outline" data-testid="report-regenerate-btn" className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2"><RefreshCw className="h-4 w-4" /> Regenerate</Button>
            <Button onClick={runQC} disabled={busy} variant="outline" data-testid="report-qc-btn" className="rounded-full border-neutral-300 hover:bg-neutral-100 gap-2"><ClipboardCheck className="h-4 w-4" /> Quality Check</Button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {["md", "pdf", "txt", "json"].map((fmt) => (
              <Button key={fmt} onClick={() => exportAs(fmt)} variant="outline" size="sm" data-testid={`report-export-${fmt}-btn`}
                className="rounded-full border-neutral-300 hover:bg-neutral-100 uppercase text-xs gap-1"><Download className="h-3 w-3" /> {fmt}</Button>
            ))}
          </div>
        </Card>

        {qc && (
          <Card title="Report Quality Check" testid="quality-check-result">
            <div className="flex items-center gap-3 mb-4">
              <div className="font-display text-3xl font-bold">{qc.score}<span className="text-base text-neutral-400">/100</span></div>
              <div className="flex-1 h-2 rounded-full bg-neutral-200 overflow-hidden"><div className="h-full bg-neutral-900 rounded-full" style={{ width: `${qc.score}%` }} /></div>
            </div>
            <div className="space-y-1.5">
              {(qc.checks || []).map((c, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  {c.pass ? <CheckCircle2 className="h-4 w-4 text-neutral-900 shrink-0 mt-0.5" /> : <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />}
                  <span className="text-neutral-600">{c.item}{c.note ? ` — ${c.note}` : ""}</span>
                </div>
              ))}
            </div>
            {qc.suggestions?.length > 0 && (
              <div className="mt-4 pt-4 border-t border-neutral-200">
                <div className="text-sm font-medium mb-2">Suggestions</div>
                <ul className="list-disc pl-5 text-sm text-neutral-600 space-y-1">{qc.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
          </Card>
        )}

        <Card title="Live Preview">
          <div className="max-h-[420px] overflow-y-auto"><Markdown>{buildPreview(f, report)}</Markdown></div>
        </Card>
      </div>
    </div>
  );
}

const Field = ({ label, value, onChange, testid }) => (
  <div><Label className="text-neutral-700 text-sm">{label}</Label>
    <Input value={value || ""} onChange={(e) => onChange(e.target.value)} className="mt-1.5 h-10" data-testid={testid} /></div>
);
const Area = ({ label, value, onChange, testid, rows = 3 }) => (
  <div><Label className="text-neutral-700 text-sm">{label}</Label>
    <Textarea value={value || ""} onChange={(e) => onChange(e.target.value)} rows={rows} className="mt-1.5" data-testid={testid} /></div>
);

function buildPreview(f, r) {
  const steps = (r.steps_to_reproduce || []).map((s, i) => `${i + 1}. ${s}`).join("\n");
  return `# ${r.title || ""}\n\n**Severity:** ${r.severity || ""}  \n**Type:** ${r.vuln_type || ""}  \n**CWE:** ${r.cwe || ""}  \n**Asset:** ${r.affected_asset || f.target}\n\n## Summary\n${r.summary || ""}\n\n## Description\n${r.description || ""}\n\n## Steps to Reproduce\n${steps}\n\n## Impact\n${r.impact || ""}\n\n## Proof of Concept\n${r.poc || ""}\n\n## Remediation\n${r.remediation || ""}`;
}

/* ---------------- Evidence tab ---------------- */
function EvidenceTab({ f }) {
  const evidence = f.evidence || [];
  if (evidence.length === 0)
    return <Card><p className="text-neutral-500 text-center py-6">No evidence uploaded for this finding.</p></Card>;
  return (
    <div className="space-y-6">
      <Card title="Uploaded Evidence">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {evidence.map((e) => (
            <div key={e.id} className="rounded-lg border border-neutral-200 overflow-hidden">
              <div className="aspect-video bg-neutral-50 grid place-items-center">
                {e.kind === "image" && e.thumb ? <img src={e.thumb} alt="" className="h-full w-full object-cover" />
                  : e.kind === "video" ? <Film className="h-7 w-7 text-neutral-400" /> : <FileText className="h-7 w-7 text-neutral-400" />}
              </div>
              <div className="p-2"><div className="text-xs text-neutral-600 truncate">{e.filename}</div>
                <div className="text-[10px] uppercase text-neutral-400">{e.kind}</div></div>
            </div>
          ))}
        </div>
      </Card>

      {evidence.map((e) => e.extracted && (
        <Card key={e.id} title={`Extracted from ${e.filename}`}>
          <p className="text-sm text-neutral-600 mb-3">{e.extracted.summary}</p>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            {["urls", "endpoints", "status_codes", "parameters", "user_identifiers", "security_observations", "error_messages"].map((k) =>
              e.extracted[k]?.length > 0 && (
                <div key={k}><span className="text-neutral-400 capitalize text-xs">{k.replace(/_/g, " ")}</span>
                  <div className="text-neutral-700 font-mono text-xs break-all">{e.extracted[k].join(", ")}</div></div>
              ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
