/* KnowledgeBase.jsx - searchable gallery of vulnerability records. */
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Search, BookOpen, ChevronDown, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";

function Entry({ e, i }) {
  const [open, setOpen] = useState(false);
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.04 }}
      className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} data-testid={`kb-entry-${e.id}`} className="w-full text-left p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-display font-semibold">{e.name}</div>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="rounded-md border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-xs font-mono">{e.cwe}</span>
              <span className="rounded-md border border-neutral-900 bg-neutral-900 text-white px-2 py-0.5 text-xs">{e.owasp}</span>
            </div>
          </div>
          <ChevronDown className={`h-5 w-5 text-neutral-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
        <p className="text-sm text-neutral-500 mt-3">{e.description}</p>
      </button>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="px-5 pb-5 space-y-4 text-sm">
          <Section title="Typical attack pattern"><p className="text-neutral-600">{e.attack_pattern}</p></Section>
          <Section title="Required evidence"><List items={e.required_evidence} /></Section>
          <Section title="Common false positives"><List items={e.false_positives} /></Section>
          <Section title="Impact"><p className="text-neutral-600">{e.impact}</p></Section>
          <Section title="Remediation"><p className="text-neutral-600">{e.remediation}</p></Section>
          <Section title="References">
            <div className="space-y-1">
              {e.references?.map((r) => (
                <a key={r} href={r} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-neutral-900 link-underline w-fit">
                  <ExternalLink className="h-3.5 w-3.5" /> {r}
                </a>
              ))}
            </div>
          </Section>
        </motion.div>
      )}
    </motion.div>
  );
}

const Section = ({ title, children }) => (
  <div><div className="font-medium text-neutral-900 mb-1.5">{title}</div>{children}</div>
);
const List = ({ items }) => (
  <ul className="list-disc pl-5 space-y-1 text-neutral-600">{items?.map((x, i) => <li key={i}>{x}</li>)}</ul>
);

export default function KnowledgeBase() {
  const [kb, setKb] = useState([]);
  const [q, setQ] = useState("");
  useEffect(() => { api.get("/kb").then((r) => setKb(r.data)); }, []);
  const filtered = kb.filter((e) => (e.name + e.cwe + e.owasp + e.description).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-6" data-testid="knowledge-base-page">
      <div>
        <h1 className="font-display text-3xl font-bold flex items-center gap-2"><BookOpen className="h-7 w-7" /> Knowledge Base</h1>
        <p className="text-neutral-500 mt-1">Reference records for common vulnerability categories. Not every vulnerability ever discovered.</p>
      </div>
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search IDOR, XSS, SQLi, SSRF…"
          data-testid="knowledge-base-search-input" className="pl-9 h-11" />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((e, i) => <Entry key={e.id} e={e} i={i} />)}
      </div>
    </div>
  );
}
