import { useMemo, useState } from 'react';
import { CONTINENTS, type ContinentId } from '../lib/continents';
import {
  DEMO_NOW_YM,
  monthInputToYm,
  monthsAgoYm,
  SIGNAL_CHANNELS,
  type DatePresetId,
  type SignalChannelId,
  ymToMonthInput,
} from '../lib/signalChannels';

export type RegionFilter = 'all' | ContinentId;

export type FiltersBarProps = {
  showDurable: boolean;
  showBuzz: boolean;
  onToggleDurable: () => void;
  onToggleBuzz: () => void;
  countDurable: number;
  countBuzz: number;
  minConfiance: number;
  onMinConfianceChange: (n: number) => void;
  domaine: 'all' | 'gout' | 'parfum';
  onDomaineChange: (d: 'all' | 'gout' | 'parfum') => void;
  countGout: number;
  countParfum: number;
  region: RegionFilter;
  onRegionChange: (r: RegionFilter) => void;
  regionCounts: Record<RegionFilter, number>;
  datePreset: DatePresetId;
  dateFrom: string;
  dateTo: string;
  onDateChange: (next: {
    preset: DatePresetId;
    from: string;
    to: string;
  }) => void;
  channelOff: Partial<Record<SignalChannelId, boolean>>;
  onToggleChannel: (id: SignalChannelId) => void;
  channelCounts: Record<SignalChannelId, number>;
  shownCount: number;
};

export function FiltersBar({
  showDurable,
  showBuzz,
  onToggleDurable,
  onToggleBuzz,
  countDurable,
  countBuzz,
  minConfiance,
  onMinConfianceChange,
  domaine,
  onDomaineChange,
  countGout,
  countParfum,
  region,
  onRegionChange,
  regionCounts,
  datePreset,
  dateFrom,
  dateTo,
  onDateChange,
  channelOff,
  onToggleChannel,
  channelCounts,
  shownCount,
}: FiltersBarProps) {
  const [open, setOpen] = useState(false);
  const offChannels = SIGNAL_CHANNELS.filter((c) => channelOff[c.id]).length;
  const activeCount =
    (domaine !== 'all' ? 1 : 0) +
    (minConfiance !== 50 ? 1 : 0) +
    (datePreset !== 'all' ? 1 : 0) +
    (offChannels > 0 ? 1 : 0);
  const confPct = ((minConfiance - 50) * 2).toFixed(0);

  const datePresets = useMemo(
    () =>
      [
        { id: 'all' as const, label: 'Toutes', from: '', to: '' },
        {
          id: '3m' as const,
          label: '3 derniers mois',
          from: monthsAgoYm(DEMO_NOW_YM, 3),
          to: '',
        },
        {
          id: '6m' as const,
          label: '6 derniers mois',
          from: monthsAgoYm(DEMO_NOW_YM, 6),
          to: '',
        },
        {
          id: '12m' as const,
          label: '12 derniers mois',
          from: monthsAgoYm(DEMO_NOW_YM, 12),
          to: '',
        },
        { id: 'custom' as const, label: 'Personnalisée', from: '', to: '' },
      ] as const,
    [],
  );

  const dateLabel =
    datePreset === 'all'
      ? 'Toutes les dates'
      : datePreset === 'custom'
        ? dateFrom || dateTo
          ? `${ymToMonthInput(dateFrom) || '…'} → ${ymToMonthInput(dateTo) || '…'}`
          : 'Personnalisée'
        : (datePresets.find((p) => p.id === datePreset)?.label ?? '');

  const chLabel =
    offChannels === 0
      ? 'Tous les canaux'
      : offChannels === SIGNAL_CHANNELS.length
        ? 'Aucun canal'
        : `${SIGNAL_CHANNELS.length - offChannels} canaux`;

  const confHint =
    minConfiance === 50
      ? 'Tous les signaux sont affichés.'
      : `Signaux à ${minConfiance} % de confiance ou plus.`;

  function resetAll() {
    onDomaineChange('all');
    onMinConfianceChange(50);
    onDateChange({ preset: 'all', from: '', to: '' });
    for (const c of SIGNAL_CHANNELS) {
      if (channelOff[c.id]) onToggleChannel(c.id);
    }
  }

  function pickPreset(id: DatePresetId) {
    if (id === 'custom') {
      onDateChange({
        preset: 'custom',
        from: dateFrom || monthsAgoYm(DEMO_NOW_YM, 6),
        to: dateTo || DEMO_NOW_YM,
      });
      return;
    }
    const p = datePresets.find((x) => x.id === id);
    onDateChange({ preset: id, from: p?.from ?? '', to: p?.to ?? '' });
  }

  return (
    <div className="filter-bar">
      {open ? (
        <div className="filter-modal">
          <button
            type="button"
            className="filter-modal__scrim"
            aria-label="Fermer les filtres"
            onClick={() => setOpen(false)}
          />
          <section
            className="filter-modal__panel"
            role="dialog"
            aria-modal="true"
            aria-label="Filtres"
          >
            <div className="filter-modal__head">
              <h2 className="filter-modal__title">Filtres</h2>
              <button
                type="button"
                className="filter-modal__close"
                aria-label="Fermer"
                onClick={() => setOpen(false)}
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
            </div>

            <div className="filter-modal__body">
              <div
                className="filter-pop__group"
                role="radiogroup"
                aria-label="Division Givaudan"
              >
                <span className="tr-kicker">Division</span>
                <div className="filter-pop__cards">
                  <button
                    type="button"
                    className="filter-pop__card"
                    role="radio"
                    aria-checked={domaine === 'gout'}
                    onClick={() =>
                      onDomaineChange(domaine === 'gout' ? 'all' : 'gout')
                    }
                  >
                    <strong>Taste &amp; Wellbeing</strong>
                    <span>{countGout} signaux</span>
                  </button>
                  <button
                    type="button"
                    className="filter-pop__card"
                    role="radio"
                    aria-checked={domaine === 'parfum'}
                    onClick={() =>
                      onDomaineChange(domaine === 'parfum' ? 'all' : 'parfum')
                    }
                  >
                    <strong>Fragrance &amp; Beauty</strong>
                    <span>{countParfum} signaux</span>
                  </button>
                </div>
                <p className="filter-modal__hint">
                  Cliquer à nouveau pour afficher les deux.
                </p>
              </div>

              <div className="filter-pop__group">
                <div className="filter-pop__conf-head">
                  <span className="tr-kicker">Confiance du modèle</span>
                  <strong>
                    {minConfiance === 50 ? 'Tous' : `${minConfiance} % et +`}
                  </strong>
                </div>
                <label className="filter-pop__range">
                  <span className="visually-hidden">Confiance minimale</span>
                  <input
                    className="tr-range"
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={minConfiance}
                    onChange={(e) =>
                      onMinConfianceChange(Number(e.target.value))
                    }
                    style={{
                      background: `linear-gradient(90deg, var(--tr-accent-deep) 0%, var(--tr-accent) ${confPct}%, var(--tr-track) ${confPct}%)`,
                    }}
                  />
                </label>
                <div className="filter-pop__ticks">
                  <span>50 %</span>
                  <span>75 %</span>
                  <span>100 %</span>
                </div>
                <p className="filter-modal__hint">{confHint}</p>
              </div>

              <div
                className="filter-pop__group"
                role="radiogroup"
                aria-label="Date de décollage"
              >
                <div className="filter-pop__conf-head">
                  <span className="tr-kicker">Date de décollage</span>
                  <span className="filter-modal__side">{dateLabel}</span>
                </div>
                <div className="filter-pop__window">
                  {datePresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="filter-pop__tab"
                      role="radio"
                      aria-checked={datePreset === p.id}
                      onClick={() => pickPreset(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {datePreset === 'custom' ? (
                  <div className="filter-modal__months">
                    <label className="filter-modal__lab">
                      Du
                      <input
                        type="month"
                        className="filter-modal__month"
                        min="2025-01"
                        max="2026-12"
                        value={ymToMonthInput(dateFrom)}
                        onChange={(e) =>
                          onDateChange({
                            preset: 'custom',
                            from: monthInputToYm(e.target.value),
                            to: dateTo,
                          })
                        }
                      />
                    </label>
                    <label className="filter-modal__lab">
                      Au
                      <input
                        type="month"
                        className="filter-modal__month"
                        min="2025-01"
                        max="2026-12"
                        value={ymToMonthInput(dateTo)}
                        onChange={(e) =>
                          onDateChange({
                            preset: 'custom',
                            from: dateFrom,
                            to: monthInputToYm(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              <div
                className="filter-pop__group"
                role="group"
                aria-label="Source du signal"
              >
                <div className="filter-pop__conf-head">
                  <span className="tr-kicker">Source du signal</span>
                  <span className="filter-modal__side">{chLabel}</span>
                </div>
                <div className="filter-pop__window">
                  {SIGNAL_CHANNELS.map((c) => {
                    const on = !channelOff[c.id];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="filter-pop__tab"
                        aria-pressed={on}
                        onClick={() => onToggleChannel(c.id)}
                      >
                        {c.label}
                        <span className="tr-pill__cnt">
                          {channelCounts[c.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="filter-modal__hint">
                  Canal où le signal est apparu en premier : réseaux sociaux ou
                  presse.
                </p>
              </div>
            </div>

            <div className="filter-modal__foot">
              <button
                type="button"
                className="filter-modal__clear"
                onClick={resetAll}
              >
                Tout effacer
              </button>
              <button
                type="button"
                className="filter-modal__apply"
                onClick={() => setOpen(false)}
              >
                Afficher {shownCount} signaux
              </button>
            </div>
          </section>
        </div>
      ) : null}

      <div className="filter-bar__row">
        <div
          className="filter-bar__group"
          role="group"
          aria-labelledby="filter-region-label"
        >
          <span className="tr-kicker" id="filter-region-label">
            Région
          </span>
          <button
            type="button"
            className="tr-pill"
            aria-pressed={region === 'all'}
            onClick={() => onRegionChange('all')}
          >
            Toutes
            <span className="tr-pill__cnt">{regionCounts.all}</span>
          </button>
          {CONTINENTS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="tr-pill"
              aria-pressed={region === c.id}
              onClick={() => onRegionChange(region === c.id ? 'all' : c.id)}
            >
              {c.label}
              <span className="tr-pill__cnt">{regionCounts[c.id]}</span>
            </button>
          ))}
        </div>

        <div
          className="filter-bar__group"
          role="group"
          aria-labelledby="filter-verdict-label"
        >
          <span className="tr-kicker" id="filter-verdict-label">
            Verdict
          </span>
          <button
            type="button"
            className="tr-pill tr-pill--t"
            aria-pressed={showDurable}
            onClick={onToggleDurable}
          >
            <span className="tr-pill__dot" aria-hidden="true" />
            Tendances
            <span className="tr-pill__cnt">{countDurable}</span>
          </button>
          <button
            type="button"
            className="tr-pill tr-pill--b"
            aria-pressed={showBuzz}
            onClick={onToggleBuzz}
          >
            <span className="tr-pill__diamond" aria-hidden="true" />
            Buzz
            <span className="tr-pill__cnt">{countBuzz}</span>
          </button>
        </div>

        <button
          type="button"
          className="tr-pill filter-bar__more"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
          Plus de filtres
          {activeCount > 0 ? (
            <span className="tr-pill__badge">{activeCount}</span>
          ) : null}
        </button>
      </div>
    </div>
  );
}
