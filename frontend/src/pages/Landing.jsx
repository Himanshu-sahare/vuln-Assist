/* Landing.jsx - public marketing page. Minimal black & white, motion-forward. */
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck, ArrowRight, ScanSearch, FileText, Bot, CheckCircle2,
  Bug, GraduationCap, Users, Terminal, Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";

const ease = [0.16, 1, 0.3, 1];
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, ease, delay: i * 0.08 } }),
};

const STEPS = [
  { t: "Submit your finding", d: "Enter the authorized target and describe what you saw — in plain English, Hindi or Hinglish.", icon: ScanSearch },
  { t: "Upload evidence", d: "Attach screenshots, screen recordings and optional HTTP requests.", icon: FileText },
  { t: "AI analyzes it", d: "A structured pipeline extracts evidence, classifies the issue and scores confidence.", icon: Bot },
  { t: "Review the assessment", d: "See what's proven, what's inferred, what's missing, and CVSS severity.", icon: CheckCircle2 },
  { t: "Generate your report", d: "Produce a professional, editable vulnerability report with a quality check.", icon: FileText },
  { t: "Export & submit", d: "Download as Markdown, PDF, TXT or JSON. You stay in control.", icon: ArrowRight },
];

const BUILT_FOR = [
  { icon: Bug, t: "Bug Bounty Researchers" },
  { icon: GraduationCap, t: "VAPT Students" },
  { icon: Users, t: "Junior Security Researchers" },
  { icon: Terminal, t: "Penetration Testers" },
];

export default function Landing() {
  const { user } = useAuth();
  const cta = user ? "/app/dashboard" : "/register";

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* nav */}
      <header className="sticky top-0 z-50 glass border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-neutral-900">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-lg font-bold">VulnAssist</span>
          </Link>
          <div className="flex items-center gap-4">
            {user ? (
              <Button asChild className="bg-neutral-900 hover:bg-neutral-700 rounded-full" data-testid="landing-dashboard-btn">
                <Link to="/app/dashboard">Go to Dashboard</Link>
              </Button>
            ) : (
              <>
                <Link to="/login" className="text-sm text-neutral-600 hover:text-neutral-900 link-underline" data-testid="landing-login-link">Log in</Link>
                <Button asChild className="bg-neutral-900 hover:bg-neutral-700 rounded-full" data-testid="landing-signup-btn">
                  <Link to="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden bg-grid">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-28">
          <div className="grid lg:grid-cols-2 gap-14 items-center">
            <div>
              <motion.div variants={fadeUp} initial="hidden" animate="show"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-medium text-neutral-700 mb-7">
                <Lock className="h-3.5 w-3.5" /> For authorized security testing only
              </motion.div>
              <motion.h1 variants={fadeUp} custom={1} initial="hidden" animate="show"
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.02]">
                Turn Security Findings Into Professional Reports
              </motion.h1>
              <motion.p variants={fadeUp} custom={2} initial="hidden" animate="show"
                className="mt-7 text-lg text-neutral-500 max-w-xl leading-relaxed">
                Analyze your evidence, understand the vulnerability, identify missing proof, and create
                professional security reports with AI assistance — while you stay in control.
              </motion.p>
              <motion.div variants={fadeUp} custom={3} initial="hidden" animate="show" className="mt-9 flex flex-wrap gap-3">
                <Button asChild size="lg" className="bg-neutral-900 hover:bg-neutral-700 text-white rounded-full gap-2 h-12 px-6" data-testid="hero-cta-btn">
                  <Link to={cta}>Start analyzing <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full h-12 px-6 border-neutral-300 hover:bg-neutral-100">
                  <Link to="/login">See the demo finding</Link>
                </Button>
              </motion.div>
              <motion.div variants={fadeUp} custom={4} initial="hidden" animate="show" className="mt-7 text-xs text-neutral-400 max-w-md">
                AI analysis is an assistant, not an authoritative verdict on vulnerability validity, CVE status or bounty acceptance.
              </motion.div>
            </div>

            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.8, ease, delay: 0.2 }}>
              <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.4)]">
                <div className="flex items-center justify-between mb-5">
                  <span className="font-mono text-xs text-neutral-400">FND-2026-000123</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1 text-xs font-semibold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" /> Likely Vulnerability
                  </span>
                </div>
                <div className="text-sm text-neutral-400 mb-1">Target · example.test</div>
                <div className="font-display text-xl font-semibold mb-5">Broken Access Control / IDOR</div>
                <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
                  <span>AI Confidence</span><span className="font-mono text-neutral-900 font-semibold">78%</span>
                </div>
                <div className="h-2 rounded-full bg-neutral-200 overflow-hidden mb-6">
                  <motion.div className="h-full rounded-full bg-neutral-900" initial={{ width: 0 }} animate={{ width: "78%" }} transition={{ duration: 1, ease, delay: 0.6 }} />
                </div>
                <div className="space-y-2.5">
                  {["Resource ID visible in request", "Authenticated request captured", "Response returned another profile"].map((e, i) => (
                    <motion.div key={e} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 + i * 0.12 }}
                      className="flex items-center gap-2 text-sm text-neutral-700">
                      <CheckCircle2 className="h-4 w-4 text-neutral-900" /> {e}
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* how it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <motion.h2 variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="font-display text-3xl sm:text-4xl font-bold mb-3">How It Works</motion.h2>
        <motion.p variants={fadeUp} custom={1} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="text-neutral-500 mb-12 max-w-2xl">A structured pipeline — not just "input → answer". Every step separates what you proved from what the AI inferred.</motion.p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.div key={s.t} variants={fadeUp} custom={i} initial="hidden" whileInView="show" viewport={{ once: true }}
                className="lift rounded-xl border border-neutral-200 bg-white p-7">
                <div className="flex items-center gap-3 mb-4">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-neutral-900 text-white font-display font-bold text-sm">{i + 1}</span>
                  <Icon className="h-5 w-5 text-neutral-300" />
                </div>
                <div className="font-display font-semibold text-lg mb-1.5">{s.t}</div>
                <div className="text-sm text-neutral-500 leading-relaxed">{s.d}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* built for */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <motion.h2 variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="font-display text-3xl sm:text-4xl font-bold mb-10">Built For</motion.h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {BUILT_FOR.map((b, i) => {
            const Icon = b.icon;
            return (
              <motion.div key={b.t} variants={fadeUp} custom={i} initial="hidden" whileInView="show" viewport={{ once: true }}
                className="lift rounded-xl border border-neutral-200 bg-white p-7 text-center">
                <Icon className="h-7 w-7 text-neutral-900 mx-auto mb-3" />
                <div className="text-sm font-medium text-neutral-700">{b.t}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* privacy - honest (inverted block) */}
      <section className="section-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <motion.div variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}>
            <div className="flex items-center gap-3 mb-5">
              <ShieldCheck className="h-6 w-6 text-white" />
              <h2 className="font-display text-3xl sm:text-4xl font-bold">Privacy, Honestly</h2>
            </div>
            <p className="text-neutral-400 max-w-3xl leading-relaxed text-lg">
              Your findings are private to your account and protected by authentication and tenant isolation.
              To analyze evidence we send it to an external AI provider (Google Gemini) for processing — so we
              do <span className="text-white font-medium">not</span> claim "data never leaves your device."
              We detect and warn you about accidental secrets before analysis, you can delete any finding at any
              time, and you can export everything we store about you.
            </p>
          </motion.div>
        </div>
      </section>

      {/* footer cta */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-28 text-center">
        <motion.h2 variants={fadeUp} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="font-display text-3xl sm:text-5xl font-bold mb-5">Document your next finding professionally</motion.h2>
        <motion.p variants={fadeUp} custom={1} initial="hidden" whileInView="show" viewport={{ once: true }}
          className="text-neutral-500 mb-9 text-lg">Free to start. Load the demo finding and explore the full workflow in seconds.</motion.p>
        <motion.div variants={fadeUp} custom={2} initial="hidden" whileInView="show" viewport={{ once: true }}>
          <Button asChild size="lg" className="bg-neutral-900 hover:bg-neutral-700 text-white rounded-full h-12 px-8 gap-2" data-testid="footer-cta-btn">
            <Link to={cta}>Get Started <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </motion.div>
        <div className="mt-20 border-t border-neutral-200 pt-8 text-sm text-neutral-400">
          © 2026 VulnAssist · For authorized testing only · Not affiliated with any bug-bounty platform
        </div>
      </section>
    </div>
  );
}
