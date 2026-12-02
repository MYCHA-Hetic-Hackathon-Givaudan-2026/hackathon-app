/**
 * Continent d'un signal, dérivé côté front : l'API ne le fournit pas.
 * Clé : code pays ISO 3166-1 alpha-2 (champ `cc` du signal, ou `iso` d'une
 * région Forecastro). Découpage en six zones, comme la maquette Forecastro :
 * Moyen-Orient et Turquie en Asie, Russie et Chypre en Europe, Caraïbes et
 * Amérique centrale en Amérique du Nord. Pas d'Antarctique.
 */
export type ContinentId = 'EU' | 'AF' | 'AS' | 'OC' | 'NA' | 'SA';

export type Continent = {
  id: ContinentId;
  label: string;
  /** Centre et zoom du recentrage du globe. */
  lon: number;
  lat: number;
  zoom: number;
};

export const CONTINENTS: readonly Continent[] = [
  { id: 'EU', label: 'Europe', lon: 10, lat: 50, zoom: 3.2 },
  { id: 'AF', label: 'Afrique', lon: 18, lat: 6, zoom: 1.9 },
  { id: 'AS', label: 'Asie', lon: 78, lat: 28, zoom: 1.8 },
  { id: 'OC', label: 'Océanie', lon: 150, lat: -22, zoom: 2.2 },
  { id: 'NA', label: 'Amérique du Nord', lon: -100, lat: 36, zoom: 2 },
  { id: 'SA', label: 'Amérique du Sud', lon: -58, lat: -16, zoom: 2.3 },
];

const CODES: Record<ContinentId, string> = {
  EU: 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK',
  AF: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
  AS: 'AE AF AM AZ BD BH BN BT CC CN CX GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE',
  OC: 'AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS',
  NA: 'AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI',
  SA: 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
};

const BY_CC: ReadonlyMap<string, ContinentId> = new Map(
  (Object.entries(CODES) as [ContinentId, string][]).flatMap(([id, list]) =>
    list.split(' ').map((cc) => [cc, id] as const),
  ),
);

export function continentOf(cc: string | null | undefined): ContinentId | null {
  if (!cc) return null;
  return BY_CC.get(cc.trim().toUpperCase()) ?? null;
}

export function continentLabel(id: ContinentId): string {
  return CONTINENTS.find((c) => c.id === id)?.label ?? id;
}
