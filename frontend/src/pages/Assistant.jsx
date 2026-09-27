/* Assistant.jsx - full-page AI Security Assistant with conversation history. */
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, MessageSquare, Bot, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errText } from "@/lib/api";
import { Button } from "@/components/ui/button";
import ChatPanel from "@/components/ChatPanel";

export default function Assistant() {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);   // session id
  const [newKey, setNewKey] = useState(0);          // forces a fresh ChatPanel for "new chat"

  const loadSessions = () => api.get("/chat/sessions").then((r) => setSessions(r.data)).catch((e) => toast.error(errText(e)));
  useEffect(() => { loadSessions(); }, []);

  const newChat = () => { setSelected(null); setNewKey((k) => k + 1); };

  const del = async (id, e) => {
    e.stopPropagation();
    try { await api.delete(`/chat/sessions/${id}`); if (selected === id) newChat(); loadSessions(); }
    catch (err) { toast.error(errText(err)); }
  };

  return (
    <div className="space-y-6" data-testid="assistant-page">
      <div>
        <h1 className="font-display text-3xl font-bold flex items-center gap-2"><Bot className="h-7 w-7" /> AI Security Assistant</h1>
        <p className="text-neutral-500 mt-1">Your research companion. It assists — it never attacks targets or auto-submits reports.</p>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* sessions list */}
        <div className="lg:col-span-1 space-y-3">
          <Button onClick={newChat} data-testid="new-chat-btn" className="w-full rounded-full bg-neutral-900 hover:bg-neutral-700 text-white gap-2">
            <Plus className="h-4 w-4" /> New chat
          </Button>
          <div className="space-y-1.5">
            {sessions.map((s) => (
              <motion.button key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                onClick={() => setSelected(s.id)} data-testid={`session-${s.id}`}
                className={`group w-full flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  selected === s.id ? "bg-neutral-900 text-white" : "hover:bg-neutral-100 text-neutral-700"}`}>
                <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                <span className="truncate flex-1">{s.title}</span>
                <span onClick={(e) => del(s.id, e)} className="opacity-0 group-hover:opacity-100 hover:text-red-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </span>
              </motion.button>
            ))}
            {sessions.length === 0 && <p className="text-xs text-neutral-400 px-3 py-4">No conversations yet.</p>}
          </div>
        </div>

        {/* chat */}
        <div className="lg:col-span-3">
          <ChatPanel
            key={selected || `new-${newKey}`}
            initialSessionId={selected || undefined}
            onSessionCreated={() => loadSessions()}
            suggestions={["What is an IDOR?", "Explain CVSS simply", "How do I prove an SSRF?", "Write safe reproduction steps for XSS", "Why might a finding be a false positive?"]}
          />
        </div>
      </div>
    </div>
  );
}
