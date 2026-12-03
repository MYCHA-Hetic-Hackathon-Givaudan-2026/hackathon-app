import { useEffect, useRef, useState, type FormEvent } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { simulateCacheLatency } from '../lib/aiLatency';
import { drawOrb } from '../lib/globe/drawOrb';
import { formatTache, pollPrediction } from '../lib/forecast';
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
  const [research, setResearch] = useState('');
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchStep, setResearchStep] = useState<string | null>(null);
  const researchAbort = useRef<AbortController | null>(null);
  const [extraSuggestions, setExtraSuggestions] = useState<string[]>([]);
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Posez une question CMI, ou explorez un signal sur le globe. Les réponses arriveront ici.',
    },
  ]);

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

  useEffect(() => () => researchAbort.current?.abort(), []);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [msgs, busy]);

  if (!open) return null;

  async function predict(event: FormEvent) {
    event.preventDefault();
    const mot = research.trim();
    if (!mot || researchBusy) return;
    setResearch('');
    setMsgs((prev) => [...prev, { role: 'user', text: mot }]);
    setResearchBusy(true);
    setResearchStep('Calcul lancé');
    const ac = new AbortController();
    researchAbort.current = ac;
    try {
      const tache = await pollPrediction(
        mot,
        (etape) => setResearchStep(etape),
        ac.signal,
      );
      setMsgs((prev) => [
        ...prev,
        { role: 'assistant', text: formatTache(tache) },
      ]);
    } catch (err: unknown) {
      if (ac.signal.aborted) return;
      const message =
        err instanceof Error ? err.message : 'Prédiction indisponible';
      setMsgs((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Prédiction Forecastro impossible (${message}).`,
        },
      ]);
    } finally {
      setResearchBusy(false);
      setResearchStep(null);
    }
  }

  async function send(textArg?: string) {
    const text = (textArg ?? draft).trim();
    if (!text || busy) return;
    setDraft('');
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
            <strong>Je suis ASTRA.</strong>
            <span>Que puis-je faire pour toi ?</span>
          </div>
        </div>
      </div>

      {focusOnMount ? (
        <form
          className="assistant__composer assistant__search"
          onSubmit={predict}
        >
          <label className="visually-hidden" htmlFor="forecast-search">
            Nouvelle recherche Forecastro
          </label>
          <input
            id="forecast-search"
            className="assistant__input"
            name="mot_cle"
            placeholder="Nouvelle recherche : un aliment ou une boisson"
            autoComplete="off"
            value={research}
            disabled={researchBusy}
            onChange={(e) => setResearch(e.target.value)}
          />
          <button
            type="submit"
            className="assistant__send"
            aria-label="Lancer la prédiction"
            disabled={researchBusy || !research.trim()}
          >
            OK
          </button>
        </form>
      ) : null}

      <div className="assistant__chips">
        {[
          ...SUGGESTIONS,
          ...extraSuggestions.filter((s) => !SUGGESTIONS.includes(s)),
        ].map((label) => (
          <button
            key={label}
            type="button"
            className="assistant__chip"
            disabled={busy}
            onClick={() => void send(label)}
          >
            {label}
            <span className="assistant__chip-arrow" aria-hidden="true">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </span>
          </button>
        ))}
        {selectedSignalName ? (
          <button
            type="button"
            className="assistant__chip"
            disabled={busy}
            onClick={() =>
              void send(`Fais une veille sur ${selectedSignalName}`)
            }
          >
            Fais une veille sur {selectedSignalName}
            <span className="assistant__chip-arrow" aria-hidden="true">
              →
            </span>
          </button>
        ) : null}
      </div>

      <div
        ref={threadRef}
        className="assistant__thread"
        aria-live="polite"
        aria-busy={busy || researchBusy}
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
        {researchBusy ? (
          <div
            className="assistant__bubble assistant__bubble--busy tr-pop"
            aria-busy="true"
          >
            {researchStep ?? 'Calcul en cours'}
            <div className="tr-sk" aria-hidden="true" />
          </div>
        ) : null}
      </div>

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
