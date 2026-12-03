import { useEffect, useRef, useState } from 'react';
import type { SujetResume } from '../lib/resultat';
import type { Signal } from '../lib/signaux';
import { resolveSpark } from '../lib/spark';
import { VolumeSpark } from './VolumeSpark';

export type GalleryItem =
  | {
      key: string;
      kind: 'resultat';
      sujet: string;
      label: 'buzz' | 'tendance';
      categorie: string;
      pays?: string | null;
      real: true;
    }
  | {
      key: string;
      kind: 'signal';
      id: number;
      sujet: string;
      label: 'buzz' | 'tendance';
      categorie: string;
      pays: string;
      real: false;
      confiance_pct: number;
      decollage: string;
    };

export function buildGalleryItems(
  sujets: SujetResume[],
  signals: Signal[],
): GalleryItem[] {
  const fromSujets: GalleryItem[] = sujets.map((s) => ({
    key: `r:${s.sujet}`,
    kind: 'resultat',
    sujet: s.sujet,
    label: s.label,
    categorie: s.categorie,
    real: true,
  }));
  const sujetSet = new Set(sujets.map((s) => s.sujet.toLowerCase()));
  const fromSignals: GalleryItem[] = signals
    .filter((s) => !sujetSet.has(s.nom.toLowerCase()))
    .map((s) => ({
      key: `s:${s.id}`,
      kind: 'signal',
      id: s.id,
      sujet: s.nom,
      label: s.profil === 'buzz' ? 'buzz' : 'tendance',
      categorie: s.famille,
      pays: s.pays,
      real: false,
      confiance_pct: s.confiance_pct,
      decollage: s.decollage,
    }));
  return [...fromSujets, ...fromSignals];
}

type ProductGalleryProps = {
  items: GalleryItem[];
  selectedKey: string | null;
  onSelect: (item: GalleryItem) => void;
};

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {dir === 'left' ? <path d="M15 6l-6 6 6 6" /> : <path d="M9 6l6 6-6 6" />}
    </svg>
  );
}

export function ProductGallery({
  items,
  selectedKey,
  onSelect,
}: ProductGalleryProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  function updateOverflow() {
    const el = listRef.current;
    if (!el) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft;
    setCanPrev(left > 2);
    setCanNext(max > 2 && left < max - 2);
  }

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    updateOverflow();
    const onScroll = () => updateOverflow();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => updateOverflow());
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [items]);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !selectedKey) return;
    const safe = selectedKey.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const card = el.querySelector<HTMLElement>(`[data-gallery-key="${safe}"]`);
    if (!card) return;
    card.scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
    window.setTimeout(updateOverflow, 320);
  }, [selectedKey]);

  function scrollByPage(dir: -1 | 1) {
    const el = listRef.current;
    if (!el) return;
    const step = Math.max(200, Math.floor(el.clientWidth * 0.85));
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    el.scrollBy({
      left: dir * step,
      behavior: reduce ? 'auto' : 'smooth',
    });
  }

  if (items.length === 0) {
    return (
      <p className="product-gallery__empty" role="status">
        Aucun produit à afficher avec les filtres actuels.
      </p>
    );
  }

  return (
    <section className="product-gallery" aria-label="Produits scannés">
      <div className="product-gallery__rail">
        {canPrev ? (
          <button
            type="button"
            className="product-gallery__nav product-gallery__nav--prev"
            aria-label="Produits précédents"
            onClick={() => scrollByPage(-1)}
          >
            <Chevron dir="left" />
          </button>
        ) : null}

        <ul ref={listRef} className="product-gallery__list" tabIndex={0}>
          {items.map((item) => {
            const selected = selectedKey === item.key;
            const spark = resolveSpark({
              sujet: item.sujet,
              real: item.real,
              label: item.label,
              decollage: item.kind === 'signal' ? item.decollage : null,
            });
            return (
              <li key={item.key} data-gallery-key={item.key}>
                <button
                  type="button"
                  className={
                    selected
                      ? `product-card product-card--${item.label} product-card--on`
                      : `product-card product-card--${item.label}`
                  }
                  aria-pressed={selected}
                  onClick={() => onSelect(item)}
                >
                  <span className="product-card__badges">
                    <span
                      className={`product-card__verdict product-card__verdict--${item.label}`}
                    >
                      {item.label === 'buzz' ? 'Buzz' : 'Tendance'}
                    </span>
                    {item.real ? (
                      <span className="product-card__real">
                        Données réelles
                      </span>
                    ) : (
                      <span className="product-card__conf">
                        {item.confiance_pct} %
                      </span>
                    )}
                  </span>
                  <span className="product-card__name">{item.sujet}</span>
                  <span className="product-card__meta">
                    {item.categorie}
                    {item.pays ? ` · ${item.pays}` : ''}
                  </span>
                  <VolumeSpark
                    serie={spark.serie}
                    t0={spark.t0}
                    variant={item.label}
                  />
                </button>
              </li>
            );
          })}
        </ul>

        {canNext ? (
          <button
            type="button"
            className="product-gallery__nav product-gallery__nav--next"
            aria-label="Produits suivants"
            onClick={() => scrollByPage(1)}
          >
            <Chevron dir="right" />
          </button>
        ) : null}
      </div>
    </section>
  );
}
