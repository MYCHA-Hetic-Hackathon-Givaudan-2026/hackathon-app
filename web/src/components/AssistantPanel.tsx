import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { simulateCacheLatency } from '../lib/aiLatency';
import { drawOrb } from '../lib/globe/drawOrb';
import { postAgentMessage, type AgentAction } from '../lib/suivis';

const SUGGESTIONS = [
  'Quelle est la tendance la plus sûre ?',
  'Une tendance liée à l’huile de coco',
  'Une confiserie sûre à 80 % minimum',
  'Quels buzz faut-il éviter ?',
];

type ChatMsg = {
  role: 'user' | 'assistant';
  text: string;
  source?: 'cache' | 'direct';
};

type AssistantPanelProps = {
  focusOnMount?: boolean;
  open?: boolean;
  onClose?: () => void;
  selectedSignalId?: number | null;
  selectedSignalName?: string | null;
  onAction?: (action: AgentAction) => void;
};

export function AssistantPanel({
  focusOnMount = false,
  open = true,
  onClose,
  selectedSignalId = null,
  selectedSignalName = null,
  onAction,
}: AssistantPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [extraSuggestions, setExtraSuggestions] = useState<string[]>([]);
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Posez une question CMI, ou explorez un signal sur le globe. Les réponses arriveront ici.',
    },
  ]);

  const chips = [
    ...SUGGESTIONS,
    ...extraSuggestions.filter((s) => !SUGGESTIONS.includes(s)),
  ].filter((s) => !dismissed.includes(s));

  const veilleChip =
    selectedSignalName && !dismissed.includes(`veille:${selectedSignalName}`)
      ? `Fais une veille sur ${selectedSignalName}`
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !open) return;

    if (reduceMotion) {
      drawOrb(canvas, 0, { size: 88 });
      return;
    }

    let raf = 0;
    const tick = (now: number) => {
      drawOrb(canvas, now / 1000, { size: 88 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, reduceMotion]);

  useEffect(() => {
    if (!focusOnMount || !open) return;
    inputRef.current?.focus();
  }, [focusOnMount, open]);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  if (!open) return null;

  async function send(textArg?: string) {
    const text = (textArg ?? draft).trim();
    if (!text || busy) return;
    setDraft('');
    if (textArg) {
      setDismissed((prev) =>
        prev.includes(textArg) ? prev : [...prev, textArg],
      );
    }
    if (
      selectedSignalName &&
      text === `Fais une veille sur ${selectedSignalName}`
    ) {
      setDismissed((prev) =>
        prev.includes(`veille:${selectedSignalName}`)
          ? prev
          : [...prev, `veille:${selectedSignalName}`],
      );
    }
    setMsgs((prev) => [...prev, { role: 'user', text }]);
    setBusy(true);
    try {
      const res = await postAgentMessage(text, selectedSignalId);
      await simulateCacheLatency(res.source);
      setMsgs((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply, source: res.source },
      ]);
      setExtraSuggestions(res.suggestions ?? []);
      if (res.action) onAction?.(res.action);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Assistant indisponible';
      setMsgs((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Je n’ai pas pu joindre l’IA (${message}). L’historique des veilles est intact.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="assistant" aria-label="ASTRA, assistant IA">
      <div className="assistant__top">
        <div className="assistant__top-row">
          <p className="assistant__eyebrow">
            <span className="assistant__eyebrow-dot" aria-hidden="true" />
            ASTRA · Assistant IA
          </p>
          {onClose ? (
            <button
              type="button"
              className="assistant__collapse"
              aria-label="Replier ASTRA"
              onClick={onClose}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
          ) : null}
        </div>

        <div className="assistant__hello-row">
          <canvas
            ref={canvasRef}
            className="assistant__orb"
            width={88}
            height={88}
            aria-hidden="true"
          />
          <div className="assistant__hello">
            <strong>Je suis ASTRA</strong>
            <br />
            <span>Que puis-je faire pour toi ?</span>
          </div>
        </div>
      </div>

      <div
        ref={threadRef}
        className="assistant__thread"
        aria-live="polite"
        aria-busy={busy}
      >
        {msgs.map((m, i) => (
          <div
            key={`${m.role}-${i}`}
            className={
              m.role === 'user'
                ? 'assistant__bubble assistant__bubble--user'
                : 'assistant__bubble'
            }
          >
            {m.text}
            {m.source ? (
              <span className="assistant__source">
                {m.source === 'cache' ? 'cache' : 'direct'}
              </span>
            ) : null}
          </div>
        ))}
        {busy ? (
          <div
            className="assistant__bubble assistant__bubble--busy tr-pop"
            aria-busy="true"
          >
            Analyse en cours…
            <span className="tr-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        ) : null}
      </div>

      {chips.length > 0 || veilleChip ? (
        <div className="assistant__chips" aria-label="Suggestions">
          {chips.map((label) => (
            <button
              key={label}
              type="button"
              className="assistant__chip"
              disabled={busy}
              onClick={() => void send(label)}
            >
              {label}
            </button>
          ))}
          {veilleChip ? (
            <button
              type="button"
              className="assistant__chip"
              disabled={busy}
              onClick={() => void send(veilleChip)}
            >
              {veilleChip}
            </button>
          ) : null}
        </div>
      ) : null}

      <form
        className="assistant__composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="visually-hidden" htmlFor="assistant-input">
          Message à ASTRA
        </label>
        <input
          ref={inputRef}
          id="assistant-input"
          className="assistant__input"
          name="message"
          placeholder="Demandez à ASTRA…"
          autoComplete="off"
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="submit"
          className="assistant__send"
          aria-label="Envoyer"
          disabled={busy || !draft.trim()}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </form>
    </aside>
  );
}
