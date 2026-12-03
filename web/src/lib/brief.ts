import {
  asRecord,
  fmtInt,
  num,
  pct,
  str,
  type ForecastroResultat,
} from './resultat';
import { formatYm, type Signal } from './signaux';
import { nettete } from './verdict';

/** Collègues démo pour l’envoi de brief (maquette Forecastro v23). */
export const BRIEF_COLLEAGUES = [
  { id: 'lea', name: 'Léa Martin', role: 'Laboratoires' },
  { id: 'hugo', name: 'Hugo Bernard', role: 'Supply' },
  { id: 'sarah', name: 'Sarah Cohen', role: 'Équipes créatives' },
  { id: 'thomas', name: 'Thomas Leroy', role: 'Managers' },
  { id: 'ines', name: 'Inès Diallo', role: 'Commerciaux' },
] as const;

export type BriefColleagueId = (typeof BRIEF_COLLEAGUES)[number]['id'];

/** Audiences brief métier (maquette Forecastro). */
export const BRIEF_AUDS = [
  {
    id: 'sales',
    label: 'Commerciaux',
    desc: 'Arguments et clients à démarcher',
  },
  { id: 'mgmt', label: 'Managers', desc: 'Décision, enjeux et risques' },
  { id: 'supply', label: 'Supply', desc: 'Matières premières et prix' },
  {
    id: 'lab',
    label: 'Laboratoires',
    desc: 'Profil à reproduire et formulation',
  },
  {
    id: 'crea',
    label: 'Équipes créatives',
    desc: 'Univers, ambiance, concepts',
  },
] as const;

export type BriefAudId = (typeof BRIEF_AUDS)[number]['id'];

export type BriefSection = {
  h: string;
  items: { t: string }[];
};

const TARGETS: Record<string, string> = {
  Desserts: 'pâtisserie industrielle, boulangerie, glaces',
  Boissons: 'boissons sans alcool, sodas, boissons prêtes à boire',
  Olfactif: 'parfumerie fine, soin, hygiène',
  Épices: 'plats préparés, sauces, snacking salé',
  'Fruits tropicaux': 'boissons, glaces, produits laitiers',
  'Noix & graines': 'barres, céréales, snacking',
  'Arômes & sucre': 'boissons allégées, confiserie sans sucre',
};

const MOOD: Record<string, string> = {
  Desserts: 'gourmand, réconfort, partage',
  Boissons: 'fraîcheur, pétillant, convivial',
  Olfactif: 'sensoriel, enveloppant, signature',
  Épices: 'intense, authentique, voyage',
  'Fruits tropicaux': 'exotique, solaire, vitalité',
  'Noix & graines': 'naturel, croquant, terroir',
  'Arômes & sucre': 'léger, malin, moderne',
};

const SEASONAL = /chestnut|Thekua|Chirote|Crisp|Brown Betty/i;

function hsh(x: string): number {
  let h = 7;
  for (const ch of x) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
}

function fmtM(ym: string): string {
  if (/^\d{4}-\d{2}/.test(ym)) {
    return formatYm(ym.slice(0, 4) + ym.slice(5, 7));
  }
  return formatYm(ym);
}

/** Accroche démo (sidecar maquette, hors contrat Resultat). */
const LIKES: Record<string, string> = {
  'banana bread latte':
    'Le latte au goût de banana bread, entre café et gâteau à la banane.',
  'blanket dumplings':
    'De grandes feuilles de pâte fourrées et repliées, comme une couverture.',
  'dot cake': 'Le gâteau décoré de points de crème ou de couleur.',
};

const PAYS_FR: Record<string, string> = {
  AU: 'Australie',
  US: 'États-Unis',
  CA: 'Canada',
  NZ: 'Nouvelle-Zélande',
  GB: 'Royaume-Uni',
  FR: 'France',
  DE: 'Allemagne',
  IT: 'Italie',
  ES: 'Espagne',
  BR: 'Brésil',
  IN: 'Inde',
  JP: 'Japon',
  KR: 'Corée du Sud',
  MX: 'Mexique',
  NL: 'Pays-Bas',
  IE: 'Irlande',
  SG: 'Singapour',
  AE: 'Émirats arabes unis',
};

const CAT_FR: Record<string, string> = {
  food: 'Aliment',
  beverage: 'Boisson',
  dessert: 'Dessert',
  beauty: 'Beauté',
  fragrance: 'Parfum',
};

export type BriefFact = [string, string];

export type BriefCommon = {
  isT: boolean;
  verdict: string;
  confTxt: string;
  likes: string;
  facts: BriefFact[];
  reasons: string[];
  real: boolean;
  veilleLabel: string;
};

export type BriefPred = {
  confTxt: string;
  summary: string;
  where: { zone: string; note: string; p: number; pt: string }[];
  hz: { label: string; date: string; now?: boolean }[];
  horizonNote: string;
  products: { t: string; tag: string }[];
};

function paysFr(isoOrName: string | null | undefined): string {
  if (!isoOrName) return '—';
  const up = isoOrName.toUpperCase();
  if (PAYS_FR[up]) return PAYS_FR[up];
  if (isoOrName === 'Australia') return 'Australie';
  if (isoOrName === 'United States') return 'États-Unis';
  return isoOrName;
}

function catFr(c: string | null | undefined): string {
  if (!c) return '—';
  return CAT_FR[c.toLowerCase()] ?? c;
}

function kpiReason(
  label: string,
  value: string,
  variation: number | null,
  asPts = false,
): string | null {
  if (!value || value === '—') return null;
  let t = `${label} : ${value}`;
  if (variation != null) {
    const sign = variation > 0 ? '+' : '';
    if (asPts) {
      t += ` (${sign}${variation.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} points sur la période précédente)`;
    } else {
      t += ` (${sign}${Math.round(variation * 100)} % sur la période précédente)`;
    }
  }
  return t;
}

/** Raisons simulées du verdict (maquette) — à remplacer par `top_raisons` Data. */
export function reasonsOf(s: Signal): string[] {
  const h = hsh(s.nom);
  const conf = s.confiance_pct;
  if (s.profil === 'durable') {
    return [
      `4 mois après le décollage, l’intérêt reste ×${(1.6 + (conf - 50) / 22 + (h % 5) / 10).toFixed(1).replace('.', ',')} au-dessus de son niveau habituel`,
      'La hausse est régulière, sans pic isolé',
      h % 2
        ? `L’intérêt progresse encore depuis le décollage (+${8 + (h % 30)} %)`
        : 'Pas d’effet de saison : l’intérêt ne retombe pas d’un mois à l’autre',
    ];
  }
  return [
    `Pic brutal au décollage : ×${(2.5 + (h % 40) / 10).toFixed(1).replace('.', ',')} en un seul mois`,
    `Déjà ${35 + (h % 40)} % sous le pic, 4 mois après`,
    SEASONAL.test(s.nom)
      ? 'Intérêt saisonnier : il revient puis retombe chaque année'
      : 'Intérêt irrégulier, porté par un événement ponctuel',
  ];
}

export type MatiereTension = {
  name: string;
  lvl: 0 | 1 | 2;
  label: string;
  color: string;
  bg: string;
};

/** Tension prix estimée (démo) sur les matières. */
export function mpOf(s: Signal): MatiereTension[] {
  return s.matieres.map((m) => {
    const common =
      /^(Farine|Sucre|Beurre|Lait|Œuf|Crème|Sel|Eau|Amidon|Fécule|Riz|Pâtes|Chapelure|Levain|Soda)/i.test(
        m,
      );
    const sc = common
      ? 0
      : (s.profil === 'durable' ? s.confiance_pct : s.confiance_pct * 0.55) +
        (hsh(m) % 30);
    const lvl: 0 | 1 | 2 = sc > 100 ? 2 : sc > 80 ? 1 : 0;
    return {
      name: m,
      lvl,
      label: (['Stable', 'À surveiller', 'Hausse probable'] as const)[lvl],
      color: (['#B4B3A8', '#F09978', '#EC7E7E'] as const)[lvl],
      bg: (
        [
          'rgba(225,224,217,0.07)',
          'rgba(240,153,120,0.13)',
          'rgba(236,126,126,0.14)',
        ] as const
      )[lvl],
    };
  });
}

function sec(h: string, items: (string | null | undefined)[]): BriefSection {
  return {
    h,
    items: items.filter((t): t is string => Boolean(t)).map((t) => ({ t })),
  };
}

/**
 * Signal utilisable par `briefOf` : seed réel, sinon stub depuis Resultat / titre
 * (sujets Forecastro absents du globe).
 */
export function briefSignalOf(opts: {
  titre: string;
  signal?: Signal | null;
  resultat?: ForecastroResultat | null;
}): Signal {
  if (opts.signal) return opts.signal;
  const r = opts.resultat;
  const label = r?.prediction?.label;
  const score = r?.prediction?.score;
  const conf =
    score == null
      ? 72
      : Math.max(50, Math.min(95, Math.round(55 + Math.abs(score) * 25)));
  const rawDate = (r?.prediction?.t0 ?? r?.detecte_le ?? '202401').replace(
    /[^0-9]/g,
    '',
  );
  const ym = (rawDate.slice(0, 6) || '202401').padEnd(6, '0');
  return {
    id: -1,
    nom: opts.titre,
    famille: r?.categorie ?? 'Desserts',
    domaine: 'Goût',
    profil: label === 'buzz' ? 'buzz' : 'durable',
    confiance_pct: conf,
    croissance_pct: null,
    statut_data: null,
    cc: 'XX',
    pays: 'plusieurs marchés',
    lat: 0,
    lon: 0,
    ce_qui_plait:
      LIKES[opts.titre.toLowerCase()] ??
      `Le signal « ${opts.titre} » attire l’attention sur les réseaux et les recherches.`,
    veille_resume: `ASTRA a préparé un brief sur « ${opts.titre} » à partir des données Forecastro disponibles.`,
    matieres: [opts.titre],
    decollage: ym,
    predit_en: '202506',
    verifiable_en: '202512',
    created_at: new Date().toISOString(),
  };
}

/** Bloc « Commun à tous les métiers » (maquette v23 + KPIs Resultat si présents). */
export function briefCommonOf(
  signal: Signal,
  resultat?: ForecastroResultat | null,
): BriefCommon {
  const label =
    resultat?.prediction?.label === 'buzz' ||
    resultat?.prediction?.label === 'tendance'
      ? resultat.prediction.label
      : signal.profil === 'buzz'
        ? 'buzz'
        : 'tendance';
  const isT = label === 'tendance';
  const score = resultat?.prediction?.score;
  const net = nettete(score);
  const confTxt = net === 'serré' ? 'verdict serré' : 'verdict net';
  const likes =
    LIKES[signal.nom.toLowerCase()] ??
    (signal.ce_qui_plait.endsWith('.')
      ? signal.ce_qui_plait
      : `${signal.ce_qui_plait}.`);
  const kpis = asRecord(resultat?.veille?.kpis);
  const gt = asRecord(kpis?.google_trends);
  const tiktok = asRecord(kpis?.tiktok);
  const ytc = asRecord(kpis?.youtube_commentaires);
  const regionTop = asRecord(gt?.region_top);
  const real = Boolean(resultat);

  const facts: BriefFact[] = real
    ? [
        [
          'Pays le plus intéressé',
          paysFr(str(regionTop?.iso) ?? str(regionTop?.region)),
        ],
        ['Décollage', fmtM(resultat?.prediction?.t0 ?? signal.decollage)],
        ['Catégorie', catFr(resultat?.categorie ?? signal.famille)],
        ['Division', 'Taste & Wellbeing'],
      ]
    : [
        ['Origine', signal.pays],
        ['Décollage', fmtM(signal.decollage)],
        ['Famille', signal.famille],
        [
          'Division',
          signal.domaine === 'Parfum'
            ? 'Fragrance & Beauty'
            : 'Taste & Wellbeing',
        ],
      ];

  const reasons = real
    ? [
        kpiReason(
          'Intérêt Google sur 3 jours',
          num(gt?.interet_moyen_3j)?.toLocaleString('fr-FR', {
            maximumFractionDigits: 1,
          }) ?? '—',
          num(gt?.variation_3j),
        ),
        kpiReason(
          'Vues des nouvelles vidéos TikTok (7 j)',
          fmtInt(num(tiktok?.vues_nouvelles_videos_7j)),
          null,
        ),
        kpiReason(
          'Part d’intention dans les commentaires YouTube (6 mois)',
          pct(num(ytc?.part_intention_6m), 0),
          num(ytc?.variation_pts_intention),
          true,
        ),
      ].filter((x): x is string => Boolean(x))
    : reasonsOf(signal);

  const veille =
    resultat?.veille?.dernier_releve ?? resultat?.detecte_le ?? '1 déc. 2026';

  return {
    isT,
    verdict: isT ? 'Tendance durable' : 'Buzz',
    confTxt,
    likes,
    facts,
    reasons,
    real,
    veilleLabel: /^\d{4}-\d{2}-\d{2}/.test(veille)
      ? new Date(veille).toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : veille,
  };
}

/** Bloc « Prédiction d’ASTRA » (maquette v23). */
export function briefPredOf(
  signal: Signal,
  resultat?: ForecastroResultat | null,
): BriefPred {
  const common = briefCommonOf(signal, resultat);
  const score = resultat?.prediction?.score;
  const net = nettete(score);
  const confTxt = net === 'serré' ? 'Verdict serré' : 'Verdict net';
  const regions = Array.isArray(
    asRecord(asRecord(resultat?.veille?.kpis)?.google_trends)?.regions,
  )
    ? (asRecord(asRecord(resultat?.veille?.kpis)?.google_trends)!.regions as {
        region?: string;
        iso?: string;
        interet?: number;
      }[])
    : [];

  const where =
    regions.length > 0
      ? regions.slice(0, 3).map((r) => ({
          zone: paysFr(r.iso ?? r.region),
          note: 'intérêt Google',
          p: Math.max(0, Math.min(100, r.interet ?? 0)),
          pt: `${Math.round(r.interet ?? 0)} / 100`,
        }))
      : [
          {
            zone: signal.pays,
            note: 'marché d’origine',
            p: Math.min(97, signal.confiance_pct + 2),
            pt: `${Math.min(97, signal.confiance_pct + 2)} %`,
          },
        ];

  const t0 = fmtM(resultat?.prediction?.t0 ?? signal.decollage);
  const summary = common.isT
    ? `${net === 'serré' ? 'Verdict incertain : ' : 'Verdict net : '}le sujet semble s’installer, l’intérêt devrait durer. Recherché surtout en ${where[0]?.zone ?? signal.pays}.`
    : `${net === 'serré' ? 'Verdict incertain : ' : 'Verdict net : '}le sujet semble en phase de buzz, l’intérêt devrait retomber. Recherché surtout en ${where[0]?.zone ?? signal.pays}.`;

  return {
    confTxt,
    summary,
    where,
    hz: [
      { label: 'Décollage', date: t0 },
      {
        label: 'Courbe lue jusqu’au',
        date: common.veilleLabel,
        now: true,
      },
    ],
    horizonNote: common.isT
      ? 'Fenêtre longue : surveiller la tenue après le pic.'
      : 'Fenêtre courte : privilégier une activation rapide.',
    products: [
      {
        t: common.isT
          ? `Gamme permanente « ${signal.nom} »`
          : `Édition limitée « ${signal.nom} »`,
        tag: common.isT ? 'Gamme permanente' : 'Édition limitée',
      },
      {
        t: `Extension autour de ${signal.matieres[0] ?? signal.nom}`,
        tag: 'Extension de gamme',
      },
    ],
  };
}

/** Brief métier simulé (maquette Forecastro). */
export function briefOf(s: Signal, aud: BriefAudId): BriefSection[] {
  const T = s.profil === 'durable';
  const country = s.pays;
  const mps = mpOf(s);
  const rs = reasonsOf(s);
  const hot = mps.filter((m) => m.lvl === 2).map((m) => m.name);
  const watch = mps.filter((m) => m.lvl === 1).map((m) => m.name);
  const target = TARGETS[s.famille] || 'clients agroalimentaires';
  const first = s.veille_resume.split('. ')[0]?.replace(/\.$/, '') + '.';
  const conf = s.confiance_pct;

  if (aud === 'sales') {
    return [
      sec('Message clé', [
        `${s.nom} : ${T ? 'une tendance durable à proposer dès maintenant' : 'un buzz à exploiter vite, sans engagement long'} (${conf} % de confiance).`,
      ]),
      sec('Arguments pour le client', [
        `Ce qui plaît : ${s.ce_qui_plait.charAt(0).toLowerCase()}${s.ce_qui_plait.slice(1)}.`,
        `Signal parti de ${country} en ${fmtM(s.decollage)}.`,
        T
          ? 'Le modèle prévoit que l’intérêt tiendra au moins 2 ans.'
          : 'Fenêtre courte : l’intérêt devrait baisser dans les prochains mois.',
      ]),
      sec('Clients à cibler', [
        `Secteurs : ${target}.`,
        `Priorité aux clients présents en ${country} et pays voisins.`,
      ]),
      sec('Prochaine étape', [
        T
          ? `Proposer un échantillon ${s.nom} au prochain rendez-vous client.`
          : 'Proposer une édition limitée, livrable rapidement.',
      ]),
    ];
  }

  if (aud === 'mgmt') {
    return [
      sec('Décision proposée', [
        T
          ? conf >= 80
            ? 'Investir : lancer un projet de développement.'
            : 'Préparer : suivre le signal 3 mois avant d’investir.'
          : 'Ne pas investir sur le long terme. Option : édition limitée.',
      ]),
      sec(
        'Pourquoi',
        rs.map((x) => `${x}.`),
      ),
      sec('Enjeux', [
        `Division : ${s.domaine === 'Parfum' ? 'Fragrance & Beauty' : 'Taste & Wellbeing'}.`,
        `Marché d’origine : ${country}.`,
        `Résultat vérifiable en ${fmtM(s.verifiable_en)}.`,
      ]),
      sec('Risques', [
        `Marge d’erreur du modèle : ${100 - conf} %.`,
        hot.length
          ? `Coût : hausse de prix probable sur ${hot.join(', ')}.`
          : 'Pas de tension prix majeure attendue sur les matières.',
      ]),
    ];
  }

  if (aud === 'supply') {
    return [
      sec(
        'Matières premières concernées',
        mps.map((m) => `${m.name} : ${m.label.toLowerCase()}`),
      ),
      sec('Risque de hausse de prix', [
        hot.length
          ? `Hausse probable sur ${hot.join(', ')} si la demande se confirme.`
          : null,
        watch.length ? `À surveiller : ${watch.join(', ')}.` : null,
        !hot.length && !watch.length ? 'Aucune tension attendue.' : null,
        T
          ? `Demande attendue en hausse durable à partir de ${fmtM(s.predit_en)}.`
          : 'Demande attendue en baisse : pas de tension durable.',
      ]),
      sec(
        'Actions recommandées',
        T
          ? [
              `Sécuriser des contrats sur 12 à 24 mois${hot.length ? ` pour ${hot.join(', ')}` : ''}.`,
              'Identifier un second fournisseur.',
              `Vérifier les stocks disponibles avant ${fmtM(s.verifiable_en)}.`,
            ]
          : [
              'Acheter au coup par coup, sans contrat long.',
              'Éviter le surstock.',
            ],
      ),
      sec('Origine du signal', [
        `${country} : vérifier la disponibilité locale des matières.`,
      ]),
    ];
  }

  if (aud === 'lab') {
    return [
      sec('Profil à reproduire', [`${s.ce_qui_plait}.`]),
      sec('Matières de départ', [`${mps.map((m) => m.name).join(', ')}.`]),
      sec(
        'Pistes de formulation',
        s.domaine === 'Parfum'
          ? [
              `Construire un accord autour de : ${s.matieres[0] ?? s.nom}.`,
              'Tester une version naturelle et une version de synthèse, moins chère.',
            ]
          : [
              `Développer un arôme ${s.nom} en version naturelle.`,
              `Tester en application : ${target.split(', ')[0]}.`,
            ],
      ),
      sec('Points de vigilance', [
        hot.length
          ? `Prix en hausse sur ${hot.join(', ')} : prévoir une alternative.`
          : null,
        'Vérifier la tenue du profil en application.',
        T ? null : 'Projet court : privilégier des matières déjà en stock.',
      ]),
    ];
  }

  return [
    sec('L’univers', [first]),
    sec('Ambiance', [
      `Mots-clés : ${MOOD[s.famille] || 'sensoriel'}, ${country}.`,
      `Ce qui plaît : ${s.ce_qui_plait.charAt(0).toLowerCase()}${s.ce_qui_plait.slice(1)}.`,
    ]),
    sec('Idées de concept', [
      T
        ? `Gamme permanente « ${s.nom} revisité ».`
        : `Édition limitée « ${s.nom} », effet découverte.`,
      `Associations à tester : ${s.matieres.slice(0, 2).join(' et ')}.`,
    ]),
    sec('À éviter', [
      T
        ? 'Une identité trop liée à la mode du moment.'
        : 'Une identité long terme : la vague devrait vite retomber.',
    ]),
  ];
}
