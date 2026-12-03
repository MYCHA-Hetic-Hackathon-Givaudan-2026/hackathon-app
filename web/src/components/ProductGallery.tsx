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

export function ProductGallery({
  items,
  selectedKey,
  onSelect,
}: ProductGalleryProps) {
  if (items.length === 0) {
    return (
      <p className="product-gallery__empty" role="status">
        Aucun produit à afficher avec les filtres actuels.
      </p>
    );
  }

  return (
    <section className="product-gallery" aria-label="Produits scannés">
      <ul className="product-gallery__list">
        {items.map((item) => {
          const selected = selectedKey === item.key;
          const spark = resolveSpark({
            sujet: item.sujet,
            real: item.real,
            label: item.label,
            decollage: item.kind === 'signal' ? item.decollage : null,
          });
          return (
            <li key={item.key}>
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
                    <span className="product-card__real">Données réelles</span>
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
    </section>
  );
}
