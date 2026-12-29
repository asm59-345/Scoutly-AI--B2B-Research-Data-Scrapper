import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! Ask me about Scoutly AI features, exports, pricing plans, troubleshooting, or how many leads are in your database.',
      sources: [],
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const ask = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || sending) return;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setInput('');
    setSending(true);
    try {
      const res = await apiFetch('/api/v1/chat/ask', {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, sources: res.sources || [], engine: res.engine }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `Error: ${err.message}`, sources: [] }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="w-[340px] sm:w-[380px] h-[460px] rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#273449] flex items-center justify-between bg-slate-50 dark:bg-[#090D18]">
            <div>
              <div className="text-sm font-semibold">Scoutly RAG Assistant</div>
              <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Docs &amp; live DB Q&amp;A</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[88%] rounded-xl px-3 py-2 leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#635BDB] dark:bg-[#7567F8] text-white'
                    : 'bg-slate-100 dark:bg-[#182235] text-slate-800 dark:text-slate-100'
                }`}>
                  {m.text}
                </div>
                {m.sources?.length > 0 && (
                  <div className="text-[10px] text-slate-400 mt-1 font-mono">
                    Sources: {m.sources.join(', ')}
                  </div>
                )}
              </div>
            ))}
            {sending && <div className="text-xs text-slate-400">Searching docs...</div>}
            <div ref={endRef} />
          </div>

          <form onSubmit={ask} className="p-2.5 border-t border-slate-200 dark:border-[#273449] flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449] text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="px-3 py-2 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open support assistant"
          className="px-4 py-2.5 rounded-full bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0F172A] shadow-lg text-xs font-medium inline-flex items-center space-x-2 hover:opacity-90 transition"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Ask AI</span>
        </button>
      )}
    </div>
  );
}
