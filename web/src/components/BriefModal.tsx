import { useEffect, useState } from 'react';
import {
  BRIEF_AUDS,
  BRIEF_COLLEAGUES,
  briefCommonOf,
  briefOf,
  briefPredOf,
  type BriefAudId,
  type BriefSection,
} from '../lib/brief';
import type { ForecastroResultat } from '../lib/resultat';
import type { Signal } from '../lib/signaux';

export type BriefModalProps = {
  signal: Signal;
  resultat?: ForecastroResultat | null;
  onClose: () => void;
  onToast?: (msg: string) => void;
  /** @deprecated use onToast */
  onCopied?: (msg: string) => void;
  /** Ouvre le formulaire d’envoi (clic « Envoyer le brief » depuis la fiche). */
  startWithSend?: boolean;
};

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function PlaneIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />
    </svg>
  );
}

function DlIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function BriefModal({
  signal,
  resultat = null,
  onClose,
  onToast,
  onCopied,
  startWithSend = true,
}: BriefModalProps) {
  const notify = onToast ?? onCopied;
  const common = briefCommonOf(signal, resultat);
  const pred = briefPredOf(signal, resultat);
  const [aud, setAud] = useState<BriefAudId | null>('sales');
  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState<BriefSection[]>([]);
  const [sendOpen, setSendOpen] = useState(startWithSend);
  const [sendTo, setSendTo] = useState('');
  const [sendEmail, setSendEmail] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [sentTo, setSentTo] = useState<string[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    setLoading(true);
    setSections([]);
    const t = window.setTimeout(() => {
      setSections(briefOf(signal, aud ?? 'sales'));
      setLoading(false);
    }, 700);
    return () => window.clearTimeout(t);
  }, [signal, aud]);

  function pickAud(id: BriefAudId) {
    setAud(id);
    setSendOpen(false);
  }

  async function copyBrief() {
    const a = BRIEF_AUDS.find((x) => x.id === aud);
    const txt = [
      `Brief ${a?.label ?? ''} · ${signal.nom}`,
      '',
      common.likes,
      ...common.facts.map(([k, v]) => `${k} : ${v}`),
      '',
      ...sections.map(
        (sec, i) =>
          `${String(i + 1).padStart(2, '0')} ${sec.h}\n${sec.items.map((it) => `- ${it.t}`).join('\n')}`,
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      notify?.('Brief copié');
    } catch {
      notify?.('Copie impossible ici');
    }
  }

  function doSend() {
    const colleague = BRIEF_COLLEAGUES.find((c) => c.id === sendTo);
    const email = sendEmail.trim();
    const okEmail = EMAIL_OK.test(email);
    if (!colleague && !okEmail) return;
    const to = colleague ? `${colleague.name} (${colleague.role})` : email;
    setSentTo((prev) => [
      ...new Set([...prev, colleague ? colleague.name : email]),
    ]);
    setSendOpen(false);
    setSendTo('');
    setSendEmail('');
    setSendMsg('');
    notify?.(`Brief envoyé à ${to}`);
  }

  const sendBlocked = !(sendTo || EMAIL_OK.test(sendEmail.trim()));

  return (
    <div className="brief-drawer">
      <button
        type="button"
        className="brief-drawer__scrim"
        aria-label="Fermer le brief"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Brief"
        className="brief-drawer__panel"
      >
        <header className="brief-drawer__head">
          <div className="brief-drawer__titles">
            <span className="brief-drawer__kicker">Brief rédigé par ASTRA</span>
            <h2>{signal.nom}</h2>
          </div>
          <button
            type="button"
            className="brief-drawer__close"
            aria-label="Fermer le brief"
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
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="brief-drawer__scroll">
          <section
            className="brief-paper"
            aria-label="Commun à tous les métiers"
          >
            <div className="brief-paper__top">
              <span className="brief-paper__kicker">
                Commun à tous les métiers
              </span>
              <span
                className={
                  common.isT
                    ? 'brief-paper__pill brief-paper__pill--t'
                    : 'brief-paper__pill brief-paper__pill--b'
                }
              >
                {common.verdict} · {common.confTxt}
              </span>
            </div>
            <p className="brief-paper__likes">{common.likes}</p>
            <div className="brief-paper__facts">
              {common.facts.map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <div className="brief-paper__reasons">
              <span className="brief-paper__h">
                {common.isT
                  ? 'Pourquoi c’est une tendance'
                  : 'Pourquoi c’est un buzz'}
              </span>
              {common.reasons.map((r) => (
                <div key={r} className="brief-paper__bul">
                  <span className="brief-paper__dot" aria-hidden="true" />
                  <span>{r}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="brief-paper" aria-label="Prédiction d’ASTRA">
            <div className="brief-paper__top">
              <span className="brief-paper__kicker">Prédiction d’ASTRA</span>
              <span className="brief-paper__pill">{pred.confTxt}</span>
            </div>
            <p className="brief-paper__summary">{pred.summary}</p>
            <div className="brief-paper__cols">
              <div>
                <span className="brief-paper__h">Où ce sera viable</span>
                {pred.where.map((w) => (
                  <div key={w.zone} className="brief-paper__row">
                    <span>
                      {w.zone}
                      <small>{w.note}</small>
                    </span>
                    <span className="brief-paper__bar">
                      <i style={{ width: `${w.p}%` }} />
                    </span>
                    <b>{w.pt}</b>
                  </div>
                ))}
              </div>
              <div>
                <span className="brief-paper__h">Horizon</span>
                {pred.hz.map((h) => (
                  <div
                    key={h.label}
                    className={
                      h.now
                        ? 'brief-paper__hz brief-paper__hz--now'
                        : 'brief-paper__hz'
                    }
                  >
                    <span>{h.label}</span>
                    <b>{h.date}</b>
                  </div>
                ))}
                <small className="brief-paper__note">{pred.horizonNote}</small>
              </div>
            </div>
            <div className="brief-paper__products">
              <span className="brief-paper__h">Perspectives de produits</span>
              <div className="brief-paper__chips">
                {pred.products.map((p) => (
                  <span key={p.t} className="brief-paper__chip">
                    {p.t}
                    <small>{p.tag}</small>
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section
            className="brief-drawer__metier"
            aria-label="Selon le métier"
          >
            <span className="brief-drawer__kicker brief-drawer__kicker--soft">
              Selon le métier
            </span>
            <div className="brief-drawer__tabs" role="tablist">
              {BRIEF_AUDS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  className="brief-drawer__tab"
                  aria-selected={aud === a.id}
                  onClick={() => pickAud(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <div className="brief-paper" role="tabpanel">
              {loading ? (
                <div className="brief-drawer__loading">
                  <span className="brief-drawer__loading-dot" />
                  ASTRA rédige le brief…
                  <div className="tr-sk" style={{ width: '40%' }} />
                  <div className="tr-sk" style={{ width: '92%' }} />
                  <div className="tr-sk" style={{ width: '78%' }} />
                </div>
              ) : (
                sections.map((sec, i) => (
                  <div key={sec.h} className="brief-paper__sec">
                    <span className="brief-paper__num">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <strong>{sec.h}</strong>
                      {sec.items.map((it) => (
                        <div key={it.t} className="brief-paper__bul">
                          <span
                            className="brief-paper__dot"
                            aria-hidden="true"
                          />
                          <span>{it.t}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <footer className="brief-drawer__foot">
          {sendOpen ? (
            <div className="brief-drawer__send">
              <span className="brief-drawer__send-kicker">
                Envoyer ce brief
              </span>
              <div className="brief-drawer__send-grid">
                <label className="brief-drawer__lab">
                  Un collègue
                  <select
                    className="brief-drawer__in"
                    value={sendTo}
                    onChange={(e) => setSendTo(e.target.value)}
                  >
                    <option value="">Choisir un collègue…</option>
                    {BRIEF_COLLEAGUES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.role}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="brief-drawer__lab">
                  Ou une adresse e-mail
                  <input
                    type="email"
                    className="brief-drawer__in"
                    value={sendEmail}
                    onChange={(e) => setSendEmail(e.target.value)}
                    placeholder="prenom.nom@client.com"
                    autoComplete="off"
                  />
                </label>
              </div>
              <label className="brief-drawer__lab">
                Message (facultatif)
                <textarea
                  className="brief-drawer__in brief-drawer__in--area"
                  rows={2}
                  value={sendMsg}
                  onChange={(e) => setSendMsg(e.target.value)}
                />
              </label>
            </div>
          ) : null}

          <div className="brief-drawer__actions">
            {sendOpen ? (
              <>
                <button
                  type="button"
                  className="brief-drawer__primary"
                  onClick={doSend}
                  disabled={sendBlocked}
                >
                  Envoyer le brief
                </button>
                <button
                  type="button"
                  className="brief-drawer__ghost"
                  onClick={() => setSendOpen(false)}
                >
                  Annuler
                </button>
              </>
            ) : (
              <button
                type="button"
                className="brief-drawer__primary"
                onClick={() => setSendOpen(true)}
              >
                <PlaneIcon />
                Envoyer
              </button>
            )}
            <span className="brief-drawer__spacer" />
            <button
              type="button"
              className="brief-drawer__ghost"
              onClick={() => {
                void copyBrief();
                notify?.('Export PDF bientôt disponible — brief copié');
              }}
            >
              <DlIcon />
              Télécharger PDF
            </button>
            <button
              type="button"
              className="brief-drawer__ghost"
              onClick={() => {
                void copyBrief();
                notify?.('Export PPT bientôt disponible — brief copié');
              }}
            >
              <DlIcon />
              Télécharger PPT
            </button>
          </div>

          {sentTo.length > 0 ? (
            <p className="brief-drawer__sent" role="status">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
              Déjà envoyé à {sentTo.join(', ')}
            </p>
          ) : (
            <p className="brief-drawer__meta">
              {common.real
                ? `Rédigé par ASTRA · tous les chiffres viennent de la base Forecastro (veille du ${common.veilleLabel})`
                : 'Rédigé par ASTRA · données de démonstration'}
            </p>
          )}
        </footer>
      </section>
    </div>
  );
}
