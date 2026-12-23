import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

type AssistantReply = { answer: string; sources?: { inventory_record_id: string }[]; retrieval_mode?: string; assumptions?: string[] };
type Message = { role: "user" | "assistant"; text: string; sources?: { inventory_record_id: string }[]; assumptions?: string[] };

const suggestions = ["Which products need urgent replenishment?", "Which store has the most stockout risk?"];

export default function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { endRef.current?.scrollIntoView({ behavior: "smooth" }); inputRef.current?.focus(); } }, [open, messages, waiting]);

  async function send(text = question) {
    const value = text.trim();
    if (!value || waiting) return;
    setQuestion("");
    setError("");
    setMessages(current => [...current, { role: "user", text: value }]);
    setWaiting(true);
    try {
      const result = await api.ask(value) as AssistantReply;
      setMessages(current => [...current, { role: "assistant", text: result.answer, sources: result.sources || [], assumptions: result.assumptions || [] }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The assistant could not answer right now.");
    } finally {
      setWaiting(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void send(); }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) { if (event.key === "Escape") setOpen(false); }

  return <div className="floating-assistant">
    {open && <section className="floating-chat-panel" role="dialog" aria-modal="false" aria-labelledby="floating-chat-title">
      <header className="floating-chat-header"><div className="floating-chat-avatar" aria-hidden="true">✦</div><div className="floating-chat-title"><strong id="floating-chat-title">StockPilot assistant</strong><span>Answers from inventory data</span></div><button className="floating-chat-close" onClick={() => setOpen(false)} aria-label="Close assistant">×</button></header>
      <div className="floating-chat-messages" aria-live="polite">
        {messages.length === 0 ? <div className="floating-chat-welcome"><strong>How can I help?</strong><p>Ask about stock, replenishment, or store risk.</p>{suggestions.map(item => <button key={item} onClick={() => void send(item)}>{item}</button>)}</div> : messages.map((message, index) => <article className={`floating-message ${message.role}`} key={`${index}-${message.role}`}><span>{message.role === "user" ? "You" : "Assistant"}</span><p>{message.text}</p>{message.role === "assistant" && message.sources?.length ? <div className="floating-sources">Sources: {message.sources.slice(0, 3).map((source, i) => <Link key={`${source.inventory_record_id}-${i}`} to={`/inventory/${source.inventory_record_id}`} onClick={() => setOpen(false)}>{source.inventory_record_id}</Link>)}</div> : null}</article>)}
        {waiting && <p className="floating-chat-waiting" role="status">Checking inventory…</p>}
        {error && <p className="floating-chat-error" role="alert">{error}</p>}
        <div ref={endRef} />
      </div>
      <form className="floating-chat-compose" onSubmit={submit}><input ref={inputRef} value={question} onChange={event => setQuestion(event.target.value)} onKeyDown={keyDown} placeholder="Ask about inventory…" aria-label="Ask the assistant" maxLength={1000} disabled={waiting} /><button type="submit" disabled={waiting || !question.trim()}>Send</button></form>
      <footer className="floating-chat-footer"><Link to="/chat" onClick={() => setOpen(false)}>Open full assistant</Link><button onClick={() => { setMessages([]); setError(""); }}>Clear chat</button></footer>
    </section>}
    <button className={`floating-chat-launcher ${open ? "is-open" : ""}`} aria-label={open ? "Close assistant" : "Open assistant"} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "×" : "✦"}</button>
  </div>;
}
