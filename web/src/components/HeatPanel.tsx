import type {
  RegionInteret,
  ResultatSource,
  SujetResume,
} from '../lib/resultat';

export type HeatMode = 'heat' | 'origin' | 'missing' | 'error';

export type HeatPanelProps = {
  mode: HeatMode;
  sujet: string | null;
  verdict: 'tendance' | 'buzz' | null;
  source: ResultatSource | null;
  regions: RegionInteret[];
  originLabel: string | null;
  message: string | null;
  selectedIso: string | null;
  onSelectIso: (iso: string | null) => void;
  sujets: SujetResume[];
  sujetsSource: ResultatSource | null;
  selectedSujet: string | null;
  onSelectSujet: (sujet: string | null) => void;
};

export function HeatPanel({
  mode,
  sujet,
  verdict,
  source,
  regions,
  originLabel,
  message,
  selectedIso,
  onSelectIso,
  sujets,
  sujetsSource,
  selectedSujet,
  onSelectSujet,
}: HeatPanelProps) {
  return (
    <aside className="heat-panel" aria-label="Chaleur et sujets Forecastro">
      {sujets.length > 0 ? (
        <div className="heat-panel__sujets">
          <span className="tr-kicker" id="heat-sujets-label">
            Sujets Forecastro (démo)
          </span>
          {sujetsSource ? (
            <span
              className={
                sujetsSource === 'cache'
                  ? 'heat-badge heat-badge--cache'
                  : 'heat-badge'
              }
            >
              {sujetsSource}
            </span>
          ) : null}
          <div
            className="heat-panel__sujet-list"
            role="listbox"
            aria-labelledby="heat-sujets-label"
          >
            {sujets.map((s) => {
              const selected = selectedSujet === s.sujet;
              return (
                <button
                  key={s.sujet}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={
                    selected
                      ? `heat-sujet heat-sujet--${s.label} heat-sujet--on`
                      : `heat-sujet heat-sujet--${s.label}`
                  }
                  onClick={() => onSelectSujet(selected ? null : s.sujet)}
                >
                  <span className="heat-sujet__name">{s.sujet}</span>
                  <span className="heat-sujet__label">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {sujet ? (
        <div className="heat-panel__map">
          <header className="heat-panel__head">
            <h2 className="heat-panel__title">{sujet}</h2>
            <div className="heat-panel__meta">
              {verdict ? (
                <span className={`heat-verdict heat-verdict--${verdict}`}>
                  {verdict}
                </span>
              ) : null}
              {source ? (
                <span
                  className={
                    source === 'cache'
                      ? 'heat-badge heat-badge--cache'
                      : 'heat-badge'
                  }
                >
                  {source}
                </span>
              ) : null}
            </div>
          </header>

          {mode === 'heat' ? (
            <>
              <p className="heat-panel__legend">
                100 = le pays où le sujet pèse le plus ; ce n’est pas un nombre
                de recherches ni une confiance.
              </p>
              <ul
                className="heat-panel__countries"
                aria-label="Intérêt par pays"
              >
                {regions.map((r) => {
                  const on = selectedIso === r.iso;
                  return (
                    <li key={r.iso}>
                      <button
                        type="button"
                        className={
                          on ? 'heat-country heat-country--on' : 'heat-country'
                        }
                        aria-pressed={on}
                        onClick={() => onSelectIso(on ? null : r.iso)}
                      >
                        <span>{r.region}</span>
                        <span className="heat-country__val">
                          {r.interet}
                          <span className="heat-country__unit"> / 100</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {mode === 'origin' ? (
            <p className="heat-panel__note" role="status">
              Répartition non disponible
              {originLabel ? ` — origine : ${originLabel}` : ''}. Les produits
              du seed n’ont qu’un pays d’origine.
            </p>
          ) : null}

          {mode === 'missing' || mode === 'error' ? (
            <p className="heat-panel__note" role="status">
              {message ??
                'Pas de chaleur pour ce sujet (cache de démo absent ou service Data non branché).'}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="heat-panel__hint">
          Sélectionnez un signal du globe ou un sujet Forecastro pour passer en
          carte 2D.
        </p>
      )}
    </aside>
  );
}
