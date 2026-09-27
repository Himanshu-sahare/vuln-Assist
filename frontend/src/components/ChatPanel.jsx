/*
  ChatPanel.jsx - the AI Security Assistant conversation UI.
  Self-contained: it ensures a chat session exists (optionally tied to a finding),
  renders messages with Markdown, and sends new messages to the backend.
*/
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Send, Bot, User, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/common";

const DEFAULT_SUGGESTIONS = [
  "Explain my finding",
  "What evidence is missing?",
  "Why might this be a false positive?",
  "Explain CVSS simply",
  "Improve my reproduction steps",
];

export default function ChatPanel({ findingId, initialSessionId, suggestions = DEFAULT_SUGGESTIONS, onSessionCreated, compact }) {
  const [sessionId, setSessionId] = useState(initialSessionId || null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const endRef = useRef();

  // ensure a session exists (load existing, or create one)
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        if (initialSessionId) {
          const { data } = await api.get(`/chat/sessions/${initialSessionId}`);
          if (!active) return;
          setSessionId(initialSessionId);
          setMessages(data.messages || []);
        } else {
          const { data } = await api.post("/chat/sessions", { finding_id: findingId || null });
          if (!active) return;
          setSessionId(data.id);
          setMessages([]);
          onSessionCreated?.(data);
        }
      } catch (e) {
        toast.error(errText(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSessionId, findingId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, sending]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || !sessionId || sending) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content }]);
    setSending(true);
    try {
      const { data } = await api.post(`/chat/sessions/${sessionId}/message`, { content });
      setMessages((m) => [...m, data.reply]);
    } catch (e) {
      toast.error(errText(e));
      setMessages((m) => [...m, { role: "assistant", content: "_The assistant is temporarily unavailable. Please try again._" }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`flex flex-col ${compact ? "h-[560px]" : "h-[calc(100vh-11rem)]"} rounded-xl border border-neutral-200 bg-white overflow-hidden`}>
      {/* messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4" data-testid="chat-messages">
        {loading ? (
          <div className="grid place-items-center h-full text-neutral-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-neutral-900 mb-4"><Bot className="h-6 w-6 text-white" /></div>
            <div className="font-display font-semibold text-lg">AI Security Assistant</div>
            <p className="text-sm text-neutral-500 mt-1 max-w-sm">
              Your research companion for authorized testing. Ask about your finding, missing evidence, CVSS, or reporting.
            </p>
          </div>
        ) : (
          messages.map((m, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${m.role === "user" ? "bg-neutral-200" : "bg-neutral-900"}`}>
                {m.role === "user" ? <User className="h-4 w-4 text-neutral-700" /> : <Bot className="h-4 w-4 text-white" />}
              </div>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${m.role === "user" ? "bg-neutral-900 text-white" : "bg-neutral-50 border border-neutral-200"}`}>
                {m.role === "user" ? <div className="text-sm whitespace-pre-wrap">{m.content}</div> : <Markdown>{m.content}</Markdown>}
              </div>
            </motion.div>
          ))
        )}
        {sending && (
          <div className="flex gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-neutral-900"><Bot className="h-4 w-4 text-white" /></div>
            <div className="rounded-2xl bg-neutral-50 border border-neutral-200 px-4 py-3">
              <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* suggestions */}
      {!loading && messages.length === 0 && (
        <div className="px-4 pb-2 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} data-testid={`suggestion-${s.slice(0, 12).replace(/\s+/g, "-").toLowerCase()}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 text-xs text-neutral-600 hover:border-neutral-900 hover:text-neutral-900 transition-colors">
              <Sparkles className="h-3 w-3" /> {s}
            </button>
          ))}
        </div>
      )}

      {/* input */}
      <div className="border-t border-neutral-200 p-3">
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            data-testid="ai-assistant-chat-input"
            placeholder="Ask the assistant… (Shift+Enter for a new line)"
            className="flex-1 resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 max-h-32"
          />
          <Button type="submit" disabled={sending || !input.trim()} data-testid="chat-send-btn"
            className="h-11 w-11 rounded-xl bg-neutral-900 hover:bg-neutral-700 text-white p-0 shrink-0">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
