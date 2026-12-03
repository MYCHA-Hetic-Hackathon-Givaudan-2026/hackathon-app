import type { RegionInteret } from '../resultat';
import { continentOf, CONTINENTS } from '../continents';

/** Centroïdes approx. des pays présents dans le cache Resultat. */
const CENTROIDS: Record<string, readonly [number, number]> = {
  AE: [54.3, 23.9],
  AU: [134.5, -25.0],
  BR: [-51.9, -14.2],
  CA: [-96.0, 56.1],
  DE: [10.5, 51.2],
  FR: [2.2, 46.2],
  GB: [-2.9, 54.1],
  ID: [118.0, -2.5],
  IE: [-8.2, 53.2],
  IN: [78.9, 21.1],
  IT: [12.6, 41.9],
  KR: [127.8, 35.9],
  MX: [-102.5, 23.6],
  MY: [109.7, 4.2],
  NL: [5.3, 52.1],
  NZ: [172.0, -41.0],
  PE: [-75.0, -9.2],
  PH: [122.0, 12.0],
  PK: [69.3, 30.4],
  SG: [103.8, 1.4],
  TH: [100.9, 15.9],
  TR: [35.2, 39.0],
  US: [-98.5, 39.8],
  ZA: [25.0, -29.0],
};

function centroidOf(iso: string): readonly [number, number] | null {
  const hit = CENTROIDS[iso.toUpperCase()];
  if (hit) return hit;
  const cont = continentOf(iso);
  if (!cont) return null;
  const c = CONTINENTS.find((x) => x.id === cont);
  return c ? [c.lon, c.lat] : null;
}

function zoomForSpan(lonSpan: number, latSpan: number): number {
  const span = Math.max(lonSpan, latSpan * 1.7);
  if (span < 20) return 3.8;
  if (span < 40) return 3.1;
  if (span < 70) return 2.4;
  if (span < 110) return 1.8;
  return 1.35;
}

export type HeatFocus = {
  lon: number;
  lat: number;
  zoom: number;
};

/**
 * Centre / zoom 2D sur les pays « chauds » d’une heatmap Resultat
 * (intérêt élevé relatif au max).
 */
export function heatFocusOf(regions: RegionInteret[]): HeatFocus | null {
  if (regions.length === 0) return null;
  const max = Math.max(...regions.map((r) => r.interet));
  const threshold = Math.max(35, max * 0.45);
  const hot = regions.filter((r) => r.interet >= threshold);
  const pick =
    hot.length > 0
      ? hot
      : [...regions].sort((a, b) => b.interet - a.interet).slice(0, 3);

  let wSum = 0;
  let lonAcc = 0;
  let latAcc = 0;
  const lons: number[] = [];
  const lats: number[] = [];

  for (const r of pick) {
    const c = centroidOf(r.iso);
    if (!c) continue;
    const w = Math.max(1, r.interet);
    wSum += w;
    lonAcc += c[0] * w;
    latAcc += c[1] * w;
    lons.push(c[0]);
    lats.push(c[1]);
  }

  if (wSum === 0 || lons.length === 0) return null;

  const lon = lonAcc / wSum;
  const lat = latAcc / wSum;
  const lonSpan =
    lons.length === 1 ? 18 : Math.max(...lons) - Math.min(...lons);
  const latSpan =
    lats.length === 1 ? 12 : Math.max(...lats) - Math.min(...lats);

  return {
    lon,
    lat,
    zoom: zoomForSpan(lonSpan, latSpan),
  };
}
