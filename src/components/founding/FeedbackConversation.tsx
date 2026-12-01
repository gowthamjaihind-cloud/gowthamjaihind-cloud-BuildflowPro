import React, { useEffect, useRef, useState } from "react";
import { PaperPlaneRight, CircleNotch as Loader2 } from "@phosphor-icons/react";
import { callFeedbackAnswer, callFeedbackSkip, type FeedbackQuestion } from "../../services/firebaseFunctions";

type Msg = { role: "assistant" | "user"; text: string };

/**
 * A short feedback conversation inside the help chat: 2-3 questions, one
 * follow-up when an answer is vague (the server decides), skippable at any
 * point. Each answer is stored on the server with the workspace's usage and an
 * AI summary and tag.
 */
export const FeedbackConversation: React.FC<{
  orgId: string;
  moment: string;
  questions: FeedbackQuestion[];
  onDone: () => void;
}> = ({ orgId, moment, questions, onDone }) => {
  const intro = moment === "cancel" || moment === "inactive"
    ? "Sorry to see you go quiet. One quick question helps us fix it."
    : "Quick feedback, about a minute. It shapes what we build next. You can skip.";
  const [index, setIndex] = useState(0);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", text: intro }, { role: "assistant", text: questions[0]?.q || "" }]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<{ answer: string; followUp: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(false);
  const prevAnswer = useRef("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);

  const nextIndex = (from: number, answer: string) => {
    let i = from + 1;
    while (i < questions.length && questions[i].unlessPrev && questions[i].unlessPrev === answer) i += 1;
    return i;
  };

  const send = async (text: string) => {
    const answer = text.trim();
    if (!answer || busy || finished) return;
    setMsgs((m) => [...m, { role: "user", text: answer }]);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const q = questions[index];
      const after = nextIndex(index, pending ? pending.answer : answer);
      const last = after >= questions.length;
      const r = await callFeedbackAnswer({
        orgId, moment, index,
        answer: pending ? pending.answer : answer,
        ...(pending ? { followUp: { question: pending.followUp, answer } } : {}),
        last,
      });
      if (r.followUp && !pending) {
        setPending({ answer, followUp: r.followUp });
        setMsgs((m) => [...m, { role: "assistant", text: r.followUp! }]);
        return;
      }
      prevAnswer.current = pending ? pending.answer : answer;
      setPending(null);
      if (last) {
        setFinished(true);
        setMsgs((m) => [...m, { role: "assistant", text: "Thank you. That's all, and it helps a lot." }]);
        setTimeout(onDone, 2500);
      } else {
        setIndex(after);
        setMsgs((m) => [...m, { role: "assistant", text: questions[after].q }]);
      }
      void q;
    } catch {
      setError("That didn't send. Try again, or skip.");
    } finally {
      setBusy(false);
    }
  };

  const skip = async () => {
    setBusy(true);
    try { await callFeedbackSkip(orgId, moment); } catch { /* skipping must never trap anyone */ }
    onDone();
  };

  const q = questions[index];
  const showChoices = !pending && !finished && !!q?.choices?.length;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-sm">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
            <p className={m.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-md bg-primary text-on-primary px-3 py-2" : "max-w-[90%] text-ink"}>{m.text}</p>
          </div>
        ))}
        {showChoices && (
          <div className="flex flex-wrap gap-2">
            {q!.choices!.map((c) => (
              <button key={c} onClick={() => send(c)} disabled={busy} className="text-xs font-bold px-3 py-1.5 rounded-full border border-divider hover:bg-surface-2 disabled:opacity-50 cursor-pointer">{c}</button>
            ))}
          </div>
        )}
        {busy && <p className="text-ink-muted flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> …</p>}
        {error && <p className="text-danger text-xs font-bold">{error}</p>}
        <div ref={endRef} />
      </div>
      {!finished && (
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex items-center gap-2 px-3 py-3 border-t border-divider">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={showChoices ? "Pick one, or type your own" : "Type your answer"}
            maxLength={1000}
            aria-label="Your answer"
            className="flex-1 bg-surface border border-divider rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0">
            <PaperPlaneRight weight="fill" className="w-5 h-5" />
          </button>
        </form>
      )}
      <div className="flex justify-center pb-2">
        <button onClick={skip} disabled={busy && !finished} className="text-[11px] font-bold text-ink-muted hover:text-ink underline cursor-pointer">
          {finished ? "Close" : "Skip feedback"}
        </button>
      </div>
    </div>
  );
};

export default FeedbackConversation;
