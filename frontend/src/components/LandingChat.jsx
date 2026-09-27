/*
  LandingChat.jsx - floating AI assistant on the public landing page.
  Stateless: it keeps the conversation in local state and posts to the public
  endpoint each time (nothing is stored server-side, no login needed).
*/
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Send, X, Sparkles, Loader2, MessageSquare } from "lucide-react";
import { api, errText } from "@/lib/api";
import { Markdown } from "@/components/common";

const SUGGESTIONS = [
  "What is an IDOR vulnerability?",
  "How do I prove an XSS?",
  "Explain CVSS simply",
  "What evidence do I need for SSRF?",
];

export default function LandingChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef();

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, sending, open]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setInput("");
    setMessages((m) => [...m, { role: "user", content }]);
    setSending(true);
    try {
      const { data } = await api.post("/chat/public/message", { content, history });
      setMessages((m) => [...m, data.reply]);
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: `_${errText(e)}_` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* floating toggle button */}
      <motion.button
        onClick={() => setOpen((o) => !o)}
        data-testid="landing-chat-toggle"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.6, type: "spring", stiffness: 200 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 z-[60] grid h-14 w-14 place-items-center rounded-full bg-neutral-900 text-white shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)]"
        aria-label="Open AI assistant"
      >
        <AnimatePresence mode="wait">
          {open ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
              <X className="h-6 w-6" />
            </motion.span>
          ) : (
            <motion.span key="bot" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }}>
              <MessageSquare className="h-6 w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* chat panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            data-testid="landing-chat-panel"
            className="fixed bottom-24 right-6 z-[60] w-[min(92vw,384px)] h-[540px] flex flex-col rounded-2xl border border-neutral-200 bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.5)] overflow-hidden"
          >
            {/* header */}
            <div className="flex items-center gap-3 px-4 h-16 bg-neutral-900 text-white shrink-0">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10"><Bot className="h-5 w-5" /></div>
              <div className="leading-tight">
                <div className="font-display font-semibold">AI Security Assistant</div>
                <div className="text-[11px] text-neutral-400">Ask anything about VAPT & reporting</div>
              </div>
            </div>

            {/* messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="text-center pt-6">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-neutral-900 mx-auto mb-3"><Bot className="h-6 w-6 text-white" /></div>
                  <p className="text-sm text-neutral-500 px-2">Hi! I'm your security research companion. Try a question below.</p>
                </div>
              ) : (
                messages.map((m, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    className={`flex gap-2.5 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                    <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${m.role === "user" ? "bg-neutral-200" : "bg-neutral-900"}`}>
                      {m.role === "user" ? <span className="text-xs font-semibold">You</span> : <Bot className="h-4 w-4 text-white" />}
                    </div>
                    <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${m.role === "user" ? "bg-neutral-900 text-white" : "bg-neutral-50 border border-neutral-200"}`}>
                      {m.role === "user" ? <span className="whitespace-pre-wrap">{m.content}</span> : <Markdown>{m.content}</Markdown>}
                    </div>
                  </motion.div>
                ))
              )}
              {sending && (
                <div className="flex gap-2.5">
                  <div className="grid h-7 w-7 place-items-center rounded-full bg-neutral-900"><Bot className="h-4 w-4 text-white" /></div>
                  <div className="rounded-2xl bg-neutral-50 border border-neutral-200 px-3.5 py-2.5"><Loader2 className="h-4 w-4 animate-spin text-neutral-400" /></div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* suggestions */}
            {messages.length === 0 && (
              <div className="px-3 pb-2 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-2.5 py-1 text-[11px] text-neutral-600 hover:border-neutral-900 hover:text-neutral-900 transition-colors">
                    <Sparkles className="h-2.5 w-2.5" /> {s}
                  </button>
                ))}
              </div>
            )}

            {/* input */}
            <div className="border-t border-neutral-200 p-2.5 shrink-0">
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                  rows={1}
                  data-testid="landing-chat-input"
                  placeholder="Ask a question…"
                  className="flex-1 resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 max-h-24"
                />
                <button type="submit" disabled={sending || !input.trim()} data-testid="landing-chat-send"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neutral-900 text-white disabled:opacity-40">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
