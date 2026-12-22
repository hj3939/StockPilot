import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function Chat() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    try {
      const response = await api.ask(question);
      setMessages((old) => [...old, { question, ...response }]);
      setQuestion("");
    } catch (e) {
      setMessages((old) => [...old, { question, error: e instanceof Error ? e.message : "Assistant unavailable" }]);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section>
      <h1>Inventory assistant</h1>
      <div className="suggestions">{["Which products have the highest replenishment priority?", "How many records are marked stockout risk Yes?", "Show low-stock items"].map((q) => <button key={q} onClick={() => setQuestion(q)}>{q}</button>)}</div>
      <form className="chat-form" onSubmit={submit}><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about inventory" /><button disabled={loading}>{loading ? "Thinking..." : "Ask"}</button></form>
      <div className="chat">{messages.map((m, i) => <article key={i}><strong>You:</strong> {m.question}{m.error ? <p className="error">{m.error}</p> : <><p>{m.answer}</p><small>Retrieval: {m.retrieval_mode || "none"} · {m.assumptions || "Latest-snapshot basis"}</small>{m.sources?.map((s: any) => <p key={s.inventory_record_id}><Link to={`/inventory/${s.inventory_record_id}`}>Record {s.inventory_record_id}</Link></p>)}</>}</article>)}</div>
    </section>
  );
}
