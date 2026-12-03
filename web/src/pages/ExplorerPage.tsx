import { useEffect, useState } from 'react';
import { AssistantPanel } from '../components/AssistantPanel';
import { FiltersBar, type RegionFilter } from '../components/FiltersBar';
import { FollowMenu } from '../components/FollowMenu';
import { GlobeCanvas, type GlobeView } from '../components/GlobeCanvas';
import { Header } from '../components/Header';
import {
  buildGalleryItems,
  ProductGallery,
  type GalleryItem,
} from '../components/ProductGallery';
import { BriefModal } from '../components/BriefModal';
import { ProductSheet } from '../components/ProductSheet';
import { useTheme } from '../hooks/useTheme';
import { briefSignalOf } from '../lib/brief';
import { CONTINENTS, continentOf } from '../lib/continents';
import type { HeatPaint } from '../lib/globe/drawGlobe';
import { heatFocusOf } from '../lib/globe/heatFocus';
import iso3166 from '../lib/iso3166.json';
import {
  fetchResultat,
  fetchSujets,
  regionsOf,
  type ForecastroResultat,
  type RegionInteret,
  type ResultatSource,
  type SujetResume,
} from '../lib/resultat';
import {
  passesDecollage,
  primaryChannelOf,
  SIGNAL_CHANNELS,
  type DatePresetId,
  type SignalChannelId,
} from '../lib/signalChannels';
import { fetchSignaux, type Signal } from '../lib/signaux';
import { fetchSuivis, type AgentAction, type Suivi } from '../lib/suivis';

const ISO_TO_ID = iso3166 as Record<string, string>;

/** Vue d'ensemble quand on quitte un filtre de région. */
const WORLD_VIEW = { lon: 10, lat: 20, zoom: 1 } as const;

type ExplorerPageProps = {
  focusAssistant?: boolean;
};

export function ExplorerPage({ focusAssistant = false }: ExplorerPageProps) {
  const { theme, toggleTheme } = useTheme();
  const [signaux, setSignaux] = useState<Signal[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDurable, setShowDurable] = useState(true);
  const [showBuzz, setShowBuzz] = useState(true);
  const [minConfiance, setMinConfiance] = useState(50);
  const [domaine, setDomaine] = useState<'all' | 'gout' | 'parfum'>('all');
  const [datePreset, setDatePreset] = useState<DatePresetId>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [channelOff, setChannelOff] = useState<
    Partial<Record<SignalChannelId, boolean>>
  >({});
  const [region, setRegion] = useState<RegionFilter>('all');
  const [globeView, setGlobeView] = useState<GlobeView | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [suivis, setSuivis] = useState<Suivi[]>([]);
  const [followMenuOpen, setFollowMenuOpen] = useState(false);
  const [followError, setFollowError] = useState<string | null>(null);
  /** ASTRA masqué par défaut ; ouvert si on arrive via « Nouvelle recherche ». */
  const [chatOpen, setChatOpen] = useState(focusAssistant);
  /** Carte 2D par défaut ; true = globe 3D. */
  const [globe3d, setGlobe3d] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sujets, setSujets] = useState<SujetResume[]>([]);
  const [sujetsSource, setSujetsSource] = useState<ResultatSource | null>(null);
  const [selectedSujet, setSelectedSujet] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ForecastroResultat | null>(null);
  const [resultatSource, setResultatSource] = useState<ResultatSource | null>(
    null,
  );
  const [resultatError, setResultatError] = useState<string | null>(null);
  const [resultatMissing, setResultatMissing] = useState(false);
  const [resultatLoading, setResultatLoading] = useState(false);
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);

  function pickRegion(next: RegionFilter) {
    setRegion(next);
    const c = CONTINENTS.find((x) => x.id === next);
    setGlobeView((prev) => ({
      ...(c ?? WORLD_VIEW),
      key: (prev?.key ?? 0) + 1,
    }));
  }

  function showToast(msg: string) {
    setToast(msg);
  }

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const ac = new AbortController();
    setLoadError(null);
    fetchSignaux(
      {
        min_confiance: minConfiance,
      },
      ac.signal,
    )
      .then((rows) => {
        setSignaux(rows);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setSignaux([]);
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Chargement des signaux impossible',
        );
      });
    return () => ac.abort();
  }, [minConfiance]);

  useEffect(() => {
    const ac = new AbortController();
    fetchSuivis(ac.signal)
      .then((rows) => setSuivis(rows))
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setFollowError(
          err instanceof Error
            ? err.message
            : 'Chargement des suivis impossible',
        );
      });
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetchSujets(ac.signal)
      .then(({ sujets: rows, source }) => {
        setSujets(rows);
        setSujetsSource(source);
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        setSujets([]);
        setSujetsSource(null);
      });
    return () => ac.abort();
  }, []);

  const byDomaine = signaux.filter((s) => {
    if (domaine === 'gout') return s.domaine !== 'Parfum';
    if (domaine === 'parfum') return s.domaine === 'Parfum';
    return true;
  });

  const byDate = byDomaine.filter((s) =>
    passesDecollage(s.decollage, dateFrom, dateTo),
  );

  const byChannel = byDate.filter((s) => {
    const ch = primaryChannelOf(s);
    return !channelOff[ch];
  });

  const byVerdict = byChannel.filter((s) =>
    s.profil === 'durable' ? showDurable : showBuzz,
  );
  const regionCounts: Record<RegionFilter, number> = {
    all: byVerdict.length,
    ...(Object.fromEntries(
      CONTINENTS.map((c) => [
        c.id,
        byVerdict.filter((s) => continentOf(s.cc) === c.id).length,
      ]),
    ) as Record<(typeof CONTINENTS)[number]['id'], number>),
  };
  const byRegion =
    region === 'all'
      ? byChannel
      : byChannel.filter((s) => continentOf(s.cc) === region);
  const visible = byRegion.filter((s) =>
    s.profil === 'durable' ? showDurable : showBuzz,
  );
  const countDurable = byRegion.filter((s) => s.profil === 'durable').length;
  const countBuzz = byRegion.filter((s) => s.profil === 'buzz').length;
  const countGout = signaux.filter((s) => s.domaine !== 'Parfum').length;
  const countParfum = signaux.filter((s) => s.domaine === 'Parfum').length;
  const channelCounts = Object.fromEntries(
    SIGNAL_CHANNELS.map((c) => [
      c.id,
      byDate.filter((s) => primaryChannelOf(s) === c.id).length,
    ]),
  ) as Record<SignalChannelId, number>;

  useEffect(() => {
    if (selectedId == null) return;
    const inList = visible.some((s) => s.id === selectedId);
    const followed = suivis.some((s) => s.signal_id === selectedId);
    if (!inList && !followed) setSelectedId(null);
  }, [visible, selectedId, suivis]);

  const markers = visible.map((s) => ({
    id: s.id,
    nom: s.nom,
    profil: s.profil,
    confiance_pct: s.confiance_pct,
    lat: Number(s.lat),
    lon: Number(s.lon),
  }));

  const selected =
    selectedId == null
      ? null
      : (visible.find((s) => s.id === selectedId) ??
        suivis.find((s) => s.signal_id === selectedId)?.signal ??
        null);
  const motCle = selectedSujet ?? selected?.nom ?? null;
  const sheetOpen = motCle != null;
  const flat = !globe3d;

  useEffect(() => {
    if (!motCle) {
      setResultat(null);
      setResultatSource(null);
      setResultatError(null);
      setResultatMissing(false);
      setResultatLoading(false);
      setSelectedIso(null);
      return;
    }
    const ac = new AbortController();
    setResultatError(null);
    setResultatMissing(false);
    setResultatLoading(true);
    setResultat(null);
    setResultatSource(null);
    fetchResultat(motCle, ac.signal)
      .then((row) => {
        if (!row) {
          setResultat(null);
          setResultatSource(null);
          setResultatMissing(true);
          return;
        }
        setResultat(row.body);
        setResultatSource(row.source);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setResultat(null);
        setResultatSource(null);
        setResultatError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger le résultat',
        );
      })
      .finally(() => {
        if (!ac.signal.aborted) setResultatLoading(false);
      });
    return () => ac.abort();
  }, [motCle]);

  /** 2D si heatmap Resultat, 3D sinon (après résolution du fetch). */
  useEffect(() => {
    if (!motCle || resultatLoading) return;
    const hasHeatmap = regionsOf(resultat).length > 0;
    setGlobe3d(!hasHeatmap);
  }, [motCle, resultat, resultatLoading]);

  /** Recentre la carte 2D sur les pays chauds de la heatmap. */
  useEffect(() => {
    if (!motCle || resultatLoading || globe3d) return;
    const regs = regionsOf(resultat);
    const focus = heatFocusOf(regs);
    if (!focus) return;
    setGlobeView((prev) => ({
      ...focus,
      key: (prev?.key ?? 0) + 1,
    }));
  }, [motCle, resultat, resultatLoading, globe3d]);

  const regions: RegionInteret[] = regionsOf(resultat);
  const verdictLabel =
    resultat?.prediction?.label === 'buzz'
      ? 'buzz'
      : resultat?.prediction?.label === 'tendance'
        ? 'tendance'
        : selected?.profil === 'buzz'
          ? 'buzz'
          : selected?.profil === 'durable'
            ? 'tendance'
            : null;

  let heat: HeatPaint | null = null;
  if (flat && (regions.length > 0 || (selected?.cc && resultatMissing))) {
    const css = getComputedStyle(document.documentElement);
    const rgb =
      (verdictLabel === 'buzz'
        ? css.getPropertyValue('--tr-buzz-rgb')
        : css.getPropertyValue('--tr-tendance-rgb')
      ).trim() || (verdictLabel === 'buzz' ? '217,119,87' : '134,182,239');
    const mutedRgb =
      css.getPropertyValue('--tr-map-muted-rgb').trim() || '58, 69, 102';
    const minOpacity = Number(css.getPropertyValue('--tr-heat-min')) || 0.14;
    const maxOpacity = Number(css.getPropertyValue('--tr-heat-max')) || 0.9;
    const byId = new Map<
      string,
      { interet: number; region: string; iso: string }
    >();
    for (const r of regions) {
      const id = ISO_TO_ID[r.iso];
      if (id) byId.set(id, r);
    }
    heat = {
      byId,
      rgb,
      minOpacity,
      maxOpacity,
      mutedRgb,
      originId:
        regions.length === 0 && selected?.cc
          ? (ISO_TO_ID[selected.cc] ?? null)
          : null,
    };
  }
  void theme;
  void sujetsSource;
  void resultatError;

  const highlightCountryId = selectedIso
    ? (ISO_TO_ID[selectedIso] ?? null)
    : null;

  const galleryItems = buildGalleryItems(sujets, visible);
  const selectedGalleryKey = selectedSujet
    ? `r:${selectedSujet}`
    : selectedId != null
      ? `s:${selectedId}`
      : null;

  function pickGalleryItem(item: GalleryItem) {
    setSelectedIso(null);
    if (item.kind === 'resultat') {
      setSelectedId(null);
      setSelectedSujet(item.sujet);
      return;
    }
    setSelectedSujet(null);
    setSelectedId(item.id);
  }

  function closeSheet() {
    setSelectedId(null);
    setSelectedSujet(null);
    setSelectedIso(null);
    setBriefOpen(false);
  }

  function handleAgentAction(action: AgentAction) {
    if (action.signal_id != null) {
      const fromList = signaux.find((s) => s.id === action.signal_id);
      const fromSuivi = suivis.find(
        (s) => s.signal_id === action.signal_id,
      )?.signal;
      const profil = fromList?.profil ?? fromSuivi?.profil;
      if (profil === 'durable') setShowDurable(true);
      if (profil === 'buzz') setShowBuzz(true);
      setSelectedId(action.signal_id);
    }
    if (action.type === 'veille' && action.suivi_id != null) {
      const signalId = action.signal_id;
      setSuivis((prev) => {
        const existing = prev.find((s) => s.id === action.suivi_id);
        if (existing) {
          return prev.map((s) =>
            s.id === action.suivi_id ? { ...s, has_veille: true } : s,
          );
        }
        if (signalId == null) return prev;
        void fetchSuivis()
          .then(setSuivis)
          .catch(() => undefined);
        return prev;
      });
      const nom =
        signaux.find((s) => s.id === signalId)?.nom ??
        suivis.find((s) => s.signal_id === signalId)?.signal.nom;
      if (nom) setToast(`Veille activée · ${nom}`);
    }
    if (action.type === 'follow') {
      void fetchSuivis()
        .then(setSuivis)
        .catch(() => undefined);
    }
  }

  return (
    <div className="explorer">
      <Header
        followCount={suivis.length}
        onOpenFollows={() => setFollowMenuOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <FollowMenu
        open={followMenuOpen}
        suivis={suivis}
        signaux={signaux}
        onClose={() => setFollowMenuOpen(false)}
        onToast={showToast}
        onPick={(id) => {
          if (!showDurable || !showBuzz) {
            const fromList = signaux.find((s) => s.id === id);
            const fromSuivi = suivis.find((s) => s.signal_id === id)?.signal;
            const signal = fromList ?? fromSuivi;
            if (signal?.profil === 'durable') setShowDurable(true);
            if (signal?.profil === 'buzz') setShowBuzz(true);
          }
          setSelectedSujet(null);
          setSelectedId(id);
        }}
      />
      <div
        className={
          sheetOpen
            ? 'explorer__body explorer__body--sheet'
            : 'explorer__body explorer__body--wide'
        }
      >
        {sheetOpen && motCle ? (
          <ProductSheet
            key={motCle}
            titre={motCle}
            signal={selected}
            resultat={resultat}
            source={resultatSource}
            loading={resultatLoading}
            onClose={closeSheet}
            onBrief={() => setBriefOpen(true)}
          />
        ) : null}

        <section className="map-zone" aria-label="Carte des signaux">
          <div className="map-zone__stage">
            <div
              className="map-zone__mode"
              role="group"
              aria-label="Mode carte"
            >
              <button
                type="button"
                className="map-zone__mode-btn"
                aria-pressed={!globe3d}
                onClick={() => setGlobe3d(false)}
              >
                Carte 2D
              </button>
              <button
                type="button"
                className="map-zone__mode-btn"
                aria-pressed={globe3d}
                onClick={() => setGlobe3d(true)}
              >
                Globe 3D
              </button>
            </div>

            <GlobeCanvas
              markers={markers}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedSujet(null);
                setSelectedId(id);
              }}
              view={globeView}
              flat={flat}
              heat={heat}
              highlightCountryId={highlightCountryId}
              signalById={(id) => {
                const fromList = signaux.find((s) => s.id === id);
                if (fromList) {
                  return {
                    nom: fromList.nom,
                    profil: fromList.profil,
                    confiance_pct: fromList.confiance_pct,
                    famille: fromList.famille,
                    pays: fromList.pays,
                  };
                }
                const fromSuivi = suivis.find(
                  (s) => s.signal_id === id,
                )?.signal;
                if (!fromSuivi) return null;
                return {
                  nom: fromSuivi.nom,
                  profil: fromSuivi.profil,
                  confiance_pct: fromSuivi.confiance_pct,
                  famille: fromSuivi.famille,
                  pays: fromSuivi.pays,
                };
              }}
            />
            {loadError ? (
              <p className="map-zone__error" role="alert">
                {loadError}
              </p>
            ) : null}
            {followError ? (
              <p
                className="map-zone__error map-zone__error--follow"
                role="alert"
              >
                {followError}
              </p>
            ) : null}
          </div>

          <FiltersBar
            showDurable={showDurable}
            showBuzz={showBuzz}
            onToggleDurable={() =>
              setShowDurable((v) => (v && !showBuzz ? v : !v))
            }
            onToggleBuzz={() =>
              setShowBuzz((v) => (v && !showDurable ? v : !v))
            }
            countDurable={countDurable}
            countBuzz={countBuzz}
            minConfiance={minConfiance}
            onMinConfianceChange={setMinConfiance}
            domaine={domaine}
            onDomaineChange={setDomaine}
            countGout={countGout}
            countParfum={countParfum}
            region={region}
            onRegionChange={pickRegion}
            regionCounts={regionCounts}
            datePreset={datePreset}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onDateChange={({ preset, from, to }) => {
              setDatePreset(preset);
              setDateFrom(from);
              setDateTo(to);
            }}
            channelOff={channelOff}
            onToggleChannel={(id) =>
              setChannelOff((prev) => {
                const next = { ...prev, [id]: !prev[id] };
                const allOff = SIGNAL_CHANNELS.every((c) => next[c.id]);
                return allOff ? {} : next;
              })
            }
            channelCounts={channelCounts}
            shownCount={visible.length}
          />

          <ProductGallery
            items={galleryItems}
            selectedKey={selectedGalleryKey}
            onSelect={pickGalleryItem}
          />

          <div className="map-zone__footer">
            <span>
              <strong>{galleryItems.length}</strong> produits ·{' '}
              <strong>{visible.length}</strong> sur le globe
            </span>
            <span>
              {flat
                ? 'Carte 2D · chaleur si Resultat avec régions'
                : 'Globe 3D · sans heatmap sur la sélection'}
            </span>
          </div>
        </section>
      </div>

      {briefOpen && motCle ? (
        <BriefModal
          signal={briefSignalOf({
            titre: motCle,
            signal: selected,
            resultat,
          })}
          resultat={resultat}
          startWithSend
          onClose={() => setBriefOpen(false)}
          onToast={showToast}
        />
      ) : null}

      {chatOpen ? (
        <div className="astra-popup">
          <button
            type="button"
            className="astra-popup__backdrop"
            aria-label="Fermer ASTRA"
            onClick={() => setChatOpen(false)}
          />
          <div className="astra-popup__panel">
            <AssistantPanel
              focusOnMount={focusAssistant || chatOpen}
              open
              onClose={() => setChatOpen(false)}
              selectedSignalId={selectedId}
              selectedSignalName={selected?.nom ?? motCle}
              onAction={handleAgentAction}
            />
          </div>
        </div>
      ) : null}

      <button
        type="button"
        className={chatOpen ? 'astra-fab astra-fab--open' : 'astra-fab'}
        onClick={() => setChatOpen((v) => !v)}
        aria-label={chatOpen ? 'Fermer ASTRA' : 'Demander à ASTRA'}
        aria-expanded={chatOpen}
        title="Demander à ASTRA"
      >
        {chatOpen ? (
          <svg
            className="astra-fab__close-ic"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg
            className="astra-fab__icon"
            viewBox="0 0 30 27"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              d="M25.7839 10.6016C25.7839 12.7983 25.7839 17.6707 25.7839 19.5878C25.7839 21.5048 23.6538 21.7178 22.5888 21.5847C21.3241 21.5847 18.3953 21.5847 16.7978 21.5847C14.8008 21.5847 12.8039 24.3804 11.4061 25.5785C10.0082 26.7767 9.98612 25.1615 9.78643 23.9633C9.50193 22.2563 9.60885 21.5847 7.21255 21.5847C4.81624 21.5847 5.61501 21.5847 3.01902 21.5847C0.42302 21.5847 0.822404 16.9918 0.822404 15.5939C0.822404 14.1961 0.822404 9.2038 0.822404 6.20842C0.822404 3.21304 3.21873 3.61243 5.01596 3.61243C6.45374 3.61243 14.8009 3.61243 18.7947 3.61243"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <mask id="astraFabM0" fill="white">
              <path d="M27.5708 3.83387C28.5425 4.01759 29.1565 4.28833 29.1565 4.59291C29.1565 4.8975 28.5425 5.16824 27.5708 5.35195C26.4346 5.56468 25.5402 6.46392 25.3227 7.60007C25.1389 8.57183 24.8682 9.18583 24.5636 9.18583C24.259 9.18583 23.9883 8.57183 23.8046 7.60007C23.5919 6.46392 22.6926 5.56951 21.5565 5.35195C20.5847 5.16824 19.9707 4.8975 19.9707 4.59291C19.9707 4.28833 20.5847 4.01759 21.5565 3.83387C22.6926 3.62115 23.587 2.72191 23.8046 1.58576C23.9883 0.614 24.259 0 24.5636 0C24.8682 0 25.1389 0.614 25.3227 1.58576C25.5354 2.72191 26.4346 3.61632 27.5708 3.83387Z" />
            </mask>
            <path
              d="M27.5708 3.83387C28.5425 4.01759 29.1565 4.28833 29.1565 4.59291C29.1565 4.8975 28.5425 5.16824 27.5708 5.35195C26.4346 5.56468 25.5402 6.46392 25.3227 7.60007C25.1389 8.57183 24.8682 9.18583 24.5636 9.18583C24.259 9.18583 23.9883 8.57183 23.8046 7.60007C23.5919 6.46392 22.6926 5.56951 21.5565 5.35195C20.5847 5.16824 19.9707 4.8975 19.9707 4.59291C19.9707 4.28833 20.5847 4.01759 21.5565 3.83387C22.6926 3.62115 23.587 2.72191 23.8046 1.58576C23.9883 0.614 24.259 0 24.5636 0C24.8682 0 25.1389 0.614 25.3227 1.58576C25.5354 2.72191 26.4346 3.61632 27.5708 3.83387Z"
              strokeWidth="3.2"
              mask="url(#astraFabM0)"
            />
            <mask id="astraFabM1" fill="white">
              <path d="M17.7644 11.7242C19.1165 11.9798 19.9707 12.3565 19.9707 12.7803C19.9707 13.204 19.1165 13.5807 17.7644 13.8363C16.1837 14.1323 14.9393 15.3834 14.6366 16.9641C14.381 18.3162 14.0043 19.1704 13.5806 19.1704C13.1568 19.1704 12.7801 18.3162 12.5245 16.9641C12.2285 15.3834 10.9774 14.139 9.39671 13.8363C8.04469 13.5807 7.19043 13.204 7.19043 12.7803C7.19043 12.3565 8.04469 11.9798 9.39671 11.7242C10.9774 11.4283 12.2218 10.1771 12.5245 8.59642C12.7801 7.2444 13.1568 6.39014 13.5806 6.39014C14.0043 6.39014 14.381 7.2444 14.6366 8.59642C14.9326 10.1771 16.1837 11.4215 17.7644 11.7242Z" />
            </mask>
            <path
              d="M17.7644 11.7242C19.1165 11.9798 19.9707 12.3565 19.9707 12.7803C19.9707 13.204 19.1165 13.5807 17.7644 13.8363C16.1837 14.1323 14.9393 15.3834 14.6366 16.9641C14.381 18.3162 14.0043 19.1704 13.5806 19.1704C13.1568 19.1704 12.7801 18.3162 12.5245 16.9641C12.2285 15.3834 10.9774 14.139 9.39671 13.8363C8.04469 13.5807 7.19043 13.204 7.19043 12.7803C7.19043 12.3565 8.04469 11.9798 9.39671 11.7242C10.9774 11.4283 12.2218 10.1771 12.5245 8.59642C12.7801 7.2444 13.1568 6.39014 13.5806 6.39014C14.0043 6.39014 14.381 7.2444 14.6366 8.59642C14.9326 10.1771 16.1837 11.4215 17.7644 11.7242Z"
              strokeWidth="3.2"
              mask="url(#astraFabM1)"
            />
          </svg>
        )}
      </button>

      {toast ? (
        <div className="explorer-toast" role="status">
          <span className="explorer-toast__dot" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12l5 5 9-10" />
            </svg>
          </span>
          {toast}
        </div>
      ) : null}
    </div>
  );
}
