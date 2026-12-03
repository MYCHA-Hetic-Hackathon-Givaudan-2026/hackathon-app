import { useEffect, useRef, useState } from 'react';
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
import { ProductSheet } from '../components/ProductSheet';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useTheme } from '../hooks/useTheme';
import { CONTINENTS, continentOf } from '../lib/continents';
import type { HeatPaint } from '../lib/globe/drawGlobe';
import { drawOrb } from '../lib/globe/drawOrb';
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
import { fetchSignaux, type Fenetre, type Signal } from '../lib/signaux';
import { fetchSuivis, type AgentAction, type Suivi } from '../lib/suivis';

const ISO_TO_ID = iso3166 as Record<string, string>;

/** Décale la carte quand la fiche est ouverte. */
const GLOBE_SHIFT_X = -120;

/** Vue d'ensemble quand on quitte un filtre de région. */
const WORLD_VIEW = { lon: 10, lat: 20, zoom: 1 } as const;

type ExplorerPageProps = {
  focusAssistant?: boolean;
};

export function ExplorerPage({ focusAssistant = false }: ExplorerPageProps) {
  const { theme, toggleTheme } = useTheme();
  const reduceMotion = usePrefersReducedMotion();
  const [signaux, setSignaux] = useState<Signal[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showDurable, setShowDurable] = useState(true);
  const [showBuzz, setShowBuzz] = useState(true);
  const [minConfiance, setMinConfiance] = useState(50);
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const [domaine, setDomaine] = useState<'all' | 'gout' | 'parfum'>('all');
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
  const orbRef = useRef<HTMLCanvasElement>(null);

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
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => window.clearTimeout(t);
  }, [query]);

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
        q: debouncedQuery || undefined,
        fenetre,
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
  }, [minConfiance, debouncedQuery, fenetre]);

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

  useEffect(() => {
    if (chatOpen) return;
    const canvas = orbRef.current;
    if (!canvas) return;
    if (reduceMotion) {
      drawOrb(canvas, 0, { size: 56 });
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      drawOrb(canvas, now / 1000, { size: 56 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [chatOpen, reduceMotion]);

  const byDomaine = signaux.filter((s) => {
    if (domaine === 'gout') return s.domaine !== 'Parfum';
    if (domaine === 'parfum') return s.domaine === 'Parfum';
    return true;
  });

  const byVerdict = byDomaine.filter((s) =>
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
      ? byDomaine
      : byDomaine.filter((s) => continentOf(s.cc) === region);
  const visible = byRegion.filter((s) =>
    s.profil === 'durable' ? showDurable : showBuzz,
  );
  const countDurable = byRegion.filter((s) => s.profil === 'durable').length;
  const countBuzz = byRegion.filter((s) => s.profil === 'buzz').length;
  const countGout = signaux.filter((s) => s.domaine !== 'Parfum').length;
  const countParfum = signaux.filter((s) => s.domaine === 'Parfum').length;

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
        query={query}
        onQueryChange={setQuery}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <FollowMenu
        open={followMenuOpen}
        suivis={suivis}
        onClose={() => setFollowMenuOpen(false)}
        onPick={(id) => {
          if (!showDurable || !showBuzz) {
            const fromSuivi = suivis.find((s) => s.signal_id === id)?.signal;
            if (fromSuivi?.profil === 'durable') setShowDurable(true);
            if (fromSuivi?.profil === 'buzz') setShowBuzz(true);
          }
          setSelectedId(id);
        }}
      />
      <div className="explorer__body explorer__body--wide">
        <section className="map-zone" aria-label="Carte des signaux">
          <div
            className={
              sheetOpen
                ? 'map-zone__stage map-zone__stage--report'
                : 'map-zone__stage'
            }
          >
            <div
              className="map-zone__mode"
              role="group"
              aria-label="Mode carte"
            >
              <button
                type="button"
                className="tr-pill"
                aria-pressed={!globe3d}
                onClick={() => setGlobe3d(false)}
              >
                Carte 2D
              </button>
              <button
                type="button"
                className="tr-pill"
                aria-pressed={globe3d}
                onClick={() => setGlobe3d(true)}
              >
                Globe 3D
              </button>
            </div>

            <GlobeCanvas
              markers={markers}
              selectedId={selectedId}
              query={query}
              onSelect={(id) => {
                setSelectedSujet(null);
                setSelectedId(id);
              }}
              shiftX={sheetOpen ? GLOBE_SHIFT_X : 0}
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

            {sheetOpen && motCle ? (
              <ProductSheet
                key={motCle}
                titre={motCle}
                signal={selected}
                resultat={resultat}
                source={resultatSource}
                loading={resultatLoading}
                onClose={closeSheet}
                onBrief={() => {
                  setChatOpen(true);
                  showToast(`Demandez à ASTRA un brief sur « ${motCle} »`);
                }}
              />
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
            fenetre={fenetre}
            onFenetreChange={setFenetre}
            domaine={domaine}
            onDomaineChange={setDomaine}
            countGout={countGout}
            countParfum={countParfum}
            region={region}
            onRegionChange={pickRegion}
            regionCounts={regionCounts}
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
                ? 'Carte 2D · sélectionnez un produit pour la chaleur'
                : 'Globe 3D · glisser pour tourner · molette pour zoomer'}
            </span>
          </div>
        </section>
      </div>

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
        aria-label={chatOpen ? 'Fermer ASTRA' : 'Ouvrir ASTRA'}
        aria-expanded={chatOpen}
      >
        {chatOpen ? (
          <span aria-hidden="true">×</span>
        ) : (
          <canvas ref={orbRef} width={56} height={56} aria-hidden="true" />
        )}
      </button>

      {toast ? (
        <div className="explorer-toast" role="status">
          <span className="explorer-toast__dot" aria-hidden="true" />
          {toast}
        </div>
      ) : null}
    </div>
  );
}
