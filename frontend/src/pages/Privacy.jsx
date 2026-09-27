/* Privacy.jsx - honest description of how data is handled (a product feature). */
import { motion } from "framer-motion";
import { ShieldCheck, Lock, Server, KeyRound, Trash2, Eye, AlertTriangle } from "lucide-react";

const ITEMS = [
  { icon: Lock, t: "Authentication & isolation", d: "Every finding is tied to your account. Access is protected by JWT authentication and strict per-user (tenant) isolation — you can only ever see your own data." },
  { icon: Server, t: "Where AI processing happens", d: "To analyze evidence we send it to an external AI provider (Google Gemini). We do NOT claim your data never leaves your device — because when analysis runs, it does. We only send what's needed." },
  { icon: KeyRound, t: "Secret detection", d: "Before processing, we scan your text for accidental API keys, tokens, cookies and passwords, and warn you so you can redact them first." },
  { icon: Server, t: "Secure storage", d: "Uploaded screenshots and videos are stored in managed object storage and served only to you through the authenticated backend." },
  { icon: Trash2, t: "Deletion & retention", d: "You can delete any finding at any time, delete all findings at once, or delete your entire account. A retention preference is available in Settings." },
  { icon: Eye, t: "You stay in control", d: "The AI never auto-submits reports and never attacks targets. Analysis is an assistant — you review, edit and decide." },
];

export default function Privacy() {
  return (
    <div className="max-w-3xl space-y-6" data-testid="privacy-page">
      <div>
        <h1 className="font-display text-3xl font-bold flex items-center gap-2"><ShieldCheck className="h-7 w-7" /> Privacy & Security</h1>
        <p className="text-neutral-500 mt-1">How your findings are handled — described honestly.</p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-neutral-900 bg-neutral-900 text-white p-5">
        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
        <p className="text-sm leading-relaxed">
          Because this is a security tool, we treat honesty about data handling as a core feature. We avoid
          unsupported claims like "100% private" or "data never leaves your computer."
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {ITEMS.map((it, i) => {
          const Icon = it.icon;
          return (
            <motion.div key={it.t} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.05 }}
              className="rounded-xl border border-neutral-200 bg-white p-5 lift">
              <Icon className="h-6 w-6 text-neutral-900 mb-3" />
              <div className="font-display font-semibold mb-1.5">{it.t}</div>
              <p className="text-sm text-neutral-500 leading-relaxed">{it.d}</p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
