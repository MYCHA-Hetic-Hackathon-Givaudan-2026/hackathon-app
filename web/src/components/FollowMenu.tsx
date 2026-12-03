import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { buildSimilaires } from '../lib/similaires';
import type { Signal } from '../lib/signaux';
import type { Suivi } from '../lib/suivis';
import {
  createVeillePerso,
  EMPTY_VEILLE_FORM,
  loadVeillesPerso,
  matchingSignals,
  saveVeillesPerso,
  VEILLE_CANAUX,
  VEILLE_EXAMPLES,
  type VeilleForm,
  type VeillePerso,
} from '../lib/veillesPerso';

type MenuTab = 'follow' | 'sim' | 'veille';

export type FollowMenuProps = {
  open: boolean;
  suivis: Suivi[];
  signaux: Signal[];
  onClose: () => void;
  onPick: (signalId: number) => void;
  onToast?: (msg: string) => void;
};

export function FollowMenu({
  open,
  suivis,
  signaux,
  onClose,
  onPick,
  onToast,
}: FollowMenuProps) {
  const [tab, setTab] = useState<MenuTab>('follow');
  const [form, setForm] = useState<VeilleForm>(EMPTY_VEILLE_FORM);
  const [veilles, setVeilles] = useState<VeillePerso[]>([]);

  useEffect(() => {
    if (!open) return;
    setVeilles(loadVeillesPerso());
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const followed = useMemo(() => suivis.map((s) => s.signal), [suivis]);

  const similaires = useMemo(
    () => buildSimilaires(followed, signaux),
    [followed, signaux],
  );

  const matchCount = useMemo(
    () => matchingSignals(form, signaux).length,
    [form, signaux],
  );

  if (!open) return null;

  function pick(id: number) {
    onPick(id);
    onClose();
  }

  function patchForm(partial: Partial<VeilleForm>) {
    setForm((prev) => ({ ...prev, ...partial }));
  }

  function submitVeille(event: FormEvent) {
    event.preventDefault();
    const created = createVeillePerso(form, signaux);
    const next = [created, ...veilles];
    setVeilles(next);
    saveVeillesPerso(next);
    setForm(EMPTY_VEILLE_FORM);
    onToast?.(`Veille créée · ${created.name}`);
    if (created.matchIds.length === 0) {
      window.setTimeout(() => {
        onToast?.(
          'Aucun résultat pour l’instant : ASTRA continue de surveiller',
        );
      }, 1600);
    }
  }

  function deleteVeille(id: string) {
    const next = veilles.filter((v) => v.id !== id);
    setVeilles(next);
    saveVeillesPerso(next);
  }

  function showVeille(v: VeillePerso) {
    if (v.matchIds.length === 0) {
      onToast?.('Aucun signal ne correspond encore à cette veille.');
      return;
    }
    pick(v.matchIds[0]!);
  }

  return (
    <>
      <button
        type="button"
        className="follow-menu__backdrop"
        aria-label="Fermer le menu"
        onClick={onClose}
      />
      <aside className="follow-menu" aria-label="Menu Forecastro">
        <div className="follow-menu__head">
          <p className="follow-menu__brand">
            FOREC<span>ASTRO</span>
          </p>
          <button
            type="button"
            className="follow-menu__close"
            aria-label="Fermer le menu"
            onClick={onClose}
          >
            <svg
              width="18"
              height="18"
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
        </div>

        <div
          className="follow-menu__tabs"
          role="tablist"
          aria-label="Sections du menu"
        >
          {(
            [
              { id: 'follow', label: 'Suivis', count: suivis.length },
              { id: 'sim', label: 'Similaires', count: similaires.length },
              { id: 'veille', label: 'Mes veilles', count: veilles.length },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`follow-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`follow-panel-${t.id}`}
              className={
                tab === t.id
                  ? 'follow-menu__tab follow-menu__tab--on'
                  : 'follow-menu__tab'
              }
              onClick={() => setTab(t.id)}
            >
              {t.label}
              <span className="follow-menu__tab-count">{t.count}</span>
            </button>
          ))}
        </div>

        {tab === 'follow' ? (
          <div
            className="follow-menu__panel"
            role="tabpanel"
            id="follow-panel-follow"
            aria-labelledby="follow-tab-follow"
          >
            <div className="follow-menu__list">
              {suivis.length === 0 ? (
                <p className="follow-menu__empty">
                  Aucun signal suivi pour l&apos;instant. Ouvrez un signal sur
                  le globe et cliquez sur « Suivre ».
                </p>
              ) : (
                suivis.map((suivi) => {
                  const s = suivi.signal;
                  const durable = s.profil === 'durable';
                  return (
                    <button
                      key={suivi.id}
                      type="button"
                      className="follow-menu__item"
                      onClick={() => pick(s.id)}
                    >
                      <span
                        className={
                          durable
                            ? 'follow-menu__mark follow-menu__mark--t'
                            : 'follow-menu__mark follow-menu__mark--b'
                        }
                        aria-hidden="true"
                      />
                      <span className="follow-menu__item-text">
                        <span className="follow-menu__item-name">{s.nom}</span>
                        <span className="follow-menu__item-meta">
                          {durable ? 'Tendance durable' : 'Buzz'} ·{' '}
                          {s.confiance_pct} % · {s.pays}
                        </span>
                      </span>
                      {suivi.has_veille ? (
                        <span className="follow-menu__badge">Veille</span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}

        {tab === 'sim' ? (
          <div
            className="follow-menu__panel"
            role="tabpanel"
            id="follow-panel-sim"
            aria-labelledby="follow-tab-sim"
          >
            <p className="follow-menu__lead">
              Tendances et produits proches de ceux que vous suivez : même
              famille, ingrédients en commun ou même région.
            </p>
            <div className="follow-menu__list">
              {similaires.length === 0 ? (
                <p className="follow-menu__empty">
                  Suivez au moins un signal (bouton « Suivre » dans une fiche)
                  pour voir des tendances et produits similaires.
                </p>
              ) : (
                similaires.map((row) => {
                  const s = row.signal;
                  const durable = s.profil === 'durable';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className="follow-menu__item"
                      onClick={() => pick(s.id)}
                    >
                      <span
                        className={
                          durable
                            ? 'follow-menu__mark follow-menu__mark--t'
                            : 'follow-menu__mark follow-menu__mark--b'
                        }
                        aria-hidden="true"
                      />
                      <span className="follow-menu__item-text">
                        <span className="follow-menu__item-name">{s.nom}</span>
                        <span className="follow-menu__item-meta">
                          Proche de {row.from}
                          {row.why ? ` · ${row.why}` : ''}
                        </span>
                      </span>
                      <span
                        className={
                          durable
                            ? 'follow-menu__pct follow-menu__pct--t'
                            : 'follow-menu__pct follow-menu__pct--b'
                        }
                      >
                        {s.confiance_pct} %
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}

        {tab === 'veille' ? (
          <div
            className="follow-menu__panel follow-menu__panel--veille"
            role="tabpanel"
            id="follow-panel-veille"
            aria-labelledby="follow-tab-veille"
          >
            <form className="follow-menu__veille" onSubmit={submitVeille}>
              <h3 className="follow-menu__veille-title">
                Nouvelle veille personnalisée
              </h3>

              <label className="follow-menu__field">
                <span>Mot-clé</span>
                <input
                  className="follow-menu__input"
                  value={form.kw}
                  placeholder="ex. vanille, fleur d’oranger, Japon"
                  onChange={(e) => patchForm({ kw: e.target.value })}
                />
              </label>

              <fieldset className="follow-menu__fieldset">
                <legend>Type de signal</legend>
                <div className="follow-menu__chips">
                  {(
                    [
                      { id: 'all', label: 'Tous' },
                      { id: 'T', label: 'Tendances' },
                      { id: 'B', label: 'Buzz' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={
                        form.v === o.id
                          ? 'follow-menu__chip follow-menu__chip--on'
                          : 'follow-menu__chip'
                      }
                      aria-pressed={form.v === o.id}
                      onClick={() => patchForm({ v: o.id })}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="follow-menu__fieldset">
                <legend>Division</legend>
                <div className="follow-menu__chips">
                  {(
                    [
                      { id: 'all', label: 'Les deux' },
                      { id: 'TW', label: 'Taste & Wellbeing' },
                      { id: 'FB', label: 'Fragrance & Beauty' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={
                        form.div === o.id
                          ? 'follow-menu__chip follow-menu__chip--on'
                          : 'follow-menu__chip'
                      }
                      aria-pressed={form.div === o.id}
                      onClick={() => patchForm({ div: o.id })}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="follow-menu__row">
                <label className="follow-menu__field">
                  <span>Confiance minimale</span>
                  <select
                    className="follow-menu__select"
                    value={form.minConf}
                    onChange={(e) =>
                      patchForm({ minConf: Number(e.target.value) })
                    }
                  >
                    {[50, 60, 70, 80, 90].map((v) => (
                      <option key={v} value={v}>
                        {v === 50 ? 'Toutes' : `${v} % et +`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="follow-menu__field">
                  <span>Canal d’origine</span>
                  <select
                    className="follow-menu__select"
                    value={form.ch}
                    onChange={(e) =>
                      patchForm({
                        ch: e.target.value as VeilleForm['ch'],
                      })
                    }
                  >
                    {VEILLE_CANAUX.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <p className="follow-menu__hint">
                {matchCount} signal(aux) correspondent aujourd’hui. Vous serez
                notifié à chaque résultat.
              </p>

              <button type="submit" className="follow-menu__create">
                Créer la veille
              </button>
            </form>

            <div className="follow-menu__examples">
              <span className="follow-menu__examples-label">
                Exemples à essayer
              </span>
              <div className="follow-menu__example-list">
                {VEILLE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    className="follow-menu__example"
                    onClick={() => setForm(ex.form)}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="tr-kicker follow-menu__actives-label">
              Mes veilles actives
            </p>
            {veilles.length === 0 ? (
              <p className="follow-menu__empty">
                Aucune veille pour l’instant. Vous pouvez aussi demander à ASTRA
                : « Fais une veille sur la vanille ».
              </p>
            ) : (
              <ul className="follow-menu__veilles">
                {veilles.map((v) => (
                  <li key={v.id} className="follow-menu__veille-item">
                    <button
                      type="button"
                      className="follow-menu__veille-show"
                      onClick={() => showVeille(v)}
                    >
                      <strong>{v.name}</strong>
                      <span>
                        {v.matchIds.length} résultat
                        {v.matchIds.length === 1 ? '' : 's'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="follow-menu__veille-del"
                      aria-label={`Supprimer la veille ${v.name}`}
                      onClick={() => deleteVeille(v.id)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </aside>
    </>
  );
}
