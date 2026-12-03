import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import {
  AGENT_SYSTEM,
  cacheMissText,
  DEMO_SUGGESTIONS,
  DEMO_VEILLE_NOMS,
  loadCache,
  lookupCache,
  useAiCache,
  VEILLE_SYSTEM,
  veilleUserPrompt,
  type AiSource,
  type CacheEntry,
} from './ai-cache.js';
import {
  listSujets,
  lookupResultat,
  resultatCacheMissText,
} from './resultat-cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
// Image Docker : /app/api/dist → /app/web/dist ; hors image : monolithe local
const webDist = path.resolve(__dirname, '../../web/dist');

/** Charge un fichier KEY=VALUE. `override` remplace les clés déjà présentes. */
function loadEnvFile(filePath: string, override = false): void {
  if (!existsSync(filePath)) return;
  for (const raw of readFileSync(filePath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!override && process.env[key] !== undefined) continue;
    process.env[key] = value;
  }
}

// api/.env (IA locale, éventuelle base Docker) puis .env.local Neon (DATABASE_URL*).
loadEnvFile(path.join(__dirname, '../.env'));
loadEnvFile(path.join(repoRoot, '.env.local'), true);

const { DATABASE_URL, AI_BASE_URL, AI_MODEL, AI_API_KEY = '' } = process.env;
// Base de l'API Data (Swagger sur /docs). Contrat : docs/data/openapi.yaml
const { DATA_AI_URL } = process.env;
const PORT = Number(process.env.PORT ?? 3000);

/** Neon (et tout hôte avec sslmode=require) exige TLS ; le Pool local Docker non. */
function poolConfig(connectionString: string | undefined): pg.PoolConfig {
  if (!connectionString) return {};
  const isNeon = /\.neon\.tech\b/i.test(connectionString);
  const needsSsl =
    isNeon ||
    /[?&]sslmode=require\b/i.test(connectionString) ||
    process.env.PGSSLMODE === 'require';
  return {
    connectionString,
    // Neon guide : pool côté app petit si l'URL est déjà pooled (-pooler).
    ...(isNeon ? { max: 10 } : {}),
    // Neon fournit sslmode dans l'URL ; les autres hôtes TLS gardent un fallback.
    ...(!isNeon && needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const db = new pg.Pool(poolConfig(DATABASE_URL));
db.on('error', (error) => {
  console.error('Postgres pool error:', error.message);
});
const app = express();
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  const { rows } = await db.query('SELECT version()');
  res.json({ status: 'ok', db: rows[0].version });
});

app.get('/api/questions', async (_req, res) => {
  const { rows } = await db.query(
    'SELECT * FROM questions ORDER BY id DESC LIMIT 10',
  );
  res.json(rows);
});

app.post('/api/questions', async (req, res) => {
  const question = String(req.body?.question ?? '').trim();
  if (!question) {
    res.status(400).json({ error: 'Question manquante' });
    return;
  }

  try {
    const answer = await ask(question);
    const { rows } = await db.query(
      'INSERT INTO questions (question, answer) VALUES ($1, $2) RETURNING *',
      [question, answer],
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    const status = aiErrorStatus(error);
    const message = error instanceof Error ? error.message : 'IA indisponible';
    res.status(status).json({ error: message });
  }
});

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigError';
  }
}

function aiErrorStatus(error: unknown): 502 | 503 {
  return error instanceof AiConfigError ? 503 : 502;
}

// Même appel pour Ollama, Mistral, OpenAI… : seule la configuration change
async function ask(question: string, system?: string): Promise<string> {
  if (!AI_BASE_URL || !AI_MODEL) {
    throw new AiConfigError('IA non configurée (AI_BASE_URL)');
  }
  const messages: ChatMessage[] = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: question });

  let response: Response;
  try {
    response = await fetch(
      `${AI_BASE_URL.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${AI_API_KEY}`,
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages,
          max_tokens: 220,
          temperature: 0.3,
        }),
        // Ollama local peut dépasser 2 min sur machine contrainte.
        signal: AbortSignal.timeout(300_000),
      },
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'fetch failed';
    throw new Error(`IA : ${detail}`, { cause: error });
  }
  if (!response.ok) {
    throw new Error(`IA : ${response.status} ${await response.text()}`);
  }
  const data: unknown = await response.json();
  const content =
    data &&
    typeof data === 'object' &&
    'choices' in data &&
    Array.isArray((data as { choices: unknown }).choices)
      ? (data as { choices: { message?: { content?: unknown } }[] }).choices[0]
          ?.message?.content
      : undefined;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('IA : réponse inattendue');
  }
  return content.trim();
}

type AiMeta = {
  source: AiSource;
  model: string | null;
  generated_at: string;
  suggestions?: string[];
};

function ruleMeta(): AiMeta {
  return {
    source: 'direct',
    model: null,
    generated_at: new Date().toISOString(),
  };
}

function fromCache(entry: CacheEntry): AiMeta & { text: string } {
  return {
    text: entry.text,
    source: 'cache',
    model: loadCache().model || null,
    generated_at: entry.generated_at,
  };
}

function cacheMiss(kind: 'agent' | 'veille'): AiMeta & { text: string } {
  const suggestions =
    kind === 'agent'
      ? [...DEMO_SUGGESTIONS]
      : DEMO_VEILLE_NOMS.map((nom) => `Fais une veille sur ${nom}`);
  return {
    text: cacheMissText(kind),
    source: 'cache',
    model: loadCache().model || null,
    generated_at: new Date().toISOString(),
    suggestions,
  };
}

/** Cache en prod sans modèle ; appel direct sinon. Une config absente retombe sur le cache. */
async function resolveAi(
  kind: 'agent' | 'veille',
  input: string,
  question: string,
  system?: string,
): Promise<AiMeta & { text: string; hit: boolean }> {
  if (useAiCache()) {
    const found = lookupCache(kind, input);
    return found
      ? { ...fromCache(found), hit: true }
      : { ...cacheMiss(kind), hit: false };
  }
  try {
    const text = await ask(question, system);
    return {
      text,
      source: 'direct',
      model: AI_MODEL ?? null,
      generated_at: new Date().toISOString(),
      hit: true,
    };
  } catch (error) {
    if (!(error instanceof AiConfigError)) throw error;
    const found = lookupCache(kind, input);
    return found
      ? { ...fromCache(found), hit: true }
      : { ...cacheMiss(kind), hit: false };
  }
}

// Contrat Data : docs/data/openapi.yaml (Forecastro 0.2).
// Les POST répondent 202 ; le poll reste côté client (GET /api/forecast/:id)
// pour ne pas bloquer le worker le temps du calcul.
function dataBaseUrl(): string {
  if (!DATA_AI_URL) {
    throw new Error('API Data non configurée (DATA_AI_URL)');
  }
  return DATA_AI_URL.replace(/\/$/, '');
}

function dataHeaders(json = false): HeadersInit {
  const headers: Record<string, string> = {
    'ngrok-skip-browser-warning': 'true',
  };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

type DataProxyResult =
  | { ok: true; status: number; body: unknown }
  | { ok: false; status: number; error: string };

async function proxyData(
  path: string,
  init: RequestInit = {},
): Promise<DataProxyResult> {
  const response = await fetch(`${dataBaseUrl()}${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(30_000),
  });
  if (response.status === 204) {
    return { ok: true, status: 204, body: null };
  }
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: dataErrorMessage(body, response.status),
    };
  }
  return { ok: true, status: response.status, body };
}

function dataErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === 'string' && detail.trim()) return detail.trim();
    if (Array.isArray(detail)) {
      const parts = detail.flatMap((item) => {
        if (
          item &&
          typeof item === 'object' &&
          'msg' in item &&
          typeof (item as { msg: unknown }).msg === 'string'
        ) {
          return [(item as { msg: string }).msg];
        }
        return [];
      });
      if (parts.length > 0) return parts.join(' ; ');
    }
  }
  if (typeof body === 'string' && body.trim()) return body.trim();
  return `Data : ${status}`;
}

function dataUnavailable(res: express.Response): boolean {
  if (DATA_AI_URL) return false;
  res.status(503).json({ error: 'API Data non configurée (DATA_AI_URL)' });
  return true;
}

function sendDataProxy(
  res: express.Response,
  result: DataProxyResult,
  unexpected?: (body: unknown) => string | null,
  okHeaders?: Record<string, string>,
): void {
  if (!result.ok) {
    const status =
      result.status === 404 || result.status === 409 || result.status === 422
        ? result.status
        : 502;
    res.status(status).json({ error: result.error });
    return;
  }
  const bad = unexpected?.(result.body) ?? null;
  if (bad) {
    res.status(502).json({ error: bad });
    return;
  }
  if (okHeaders) res.set(okHeaders);
  res.status(result.status).json(result.body);
}

async function relayData(
  res: express.Response,
  path: string,
  init: RequestInit = {},
  unexpected?: (body: unknown) => string | null,
  okHeaders?: Record<string, string>,
): Promise<void> {
  try {
    sendDataProxy(res, await proxyData(path, init), unexpected, okHeaders);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'API Data indisponible';
    res.status(502).json({ error: message });
  }
}

function isForecastroHealth(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const health = body as {
    status?: unknown;
    modele?: unknown;
    en_cours?: unknown;
  };
  return (
    health.status === 'ok' &&
    typeof health.modele === 'boolean' &&
    typeof health.en_cours === 'boolean'
  );
}

function optionalEnum(
  value: unknown,
  allowed: readonly string[],
  name: string,
): { ok: true; value?: string } | { ok: false; error: string } {
  if (value === undefined) return { ok: true };
  if (typeof value === 'string' && allowed.includes(value)) {
    return { ok: true, value };
  }
  return { ok: false, error: `${name} invalide (${allowed.join('|')})` };
}

function readMotCleBody(
  body: unknown,
  extras: {
    categorie?: unknown;
    refaire?: unknown;
    mode?: unknown;
  },
):
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; error: string } {
  const mot_cle =
    body && typeof body === 'object' && 'mot_cle' in body
      ? String((body as { mot_cle: unknown }).mot_cle ?? '').trim()
      : '';
  if (!mot_cle) return { ok: false, error: 'mot_cle manquant' };
  const payload: Record<string, unknown> = { mot_cle };
  const categorie = optionalEnum(
    extras.categorie,
    ['food', 'beverage'],
    'categorie',
  );
  if (!categorie.ok) return categorie;
  if (categorie.value) payload.categorie = categorie.value;
  if (extras.refaire !== undefined) {
    if (typeof extras.refaire !== 'boolean') {
      return { ok: false, error: 'refaire invalide' };
    }
    payload.refaire = extras.refaire;
  }
  const mode = optionalEnum(extras.mode, ['standard', 'large'], 'mode');
  if (!mode.ok) return mode;
  if (mode.value) payload.mode = mode.value;
  return { ok: true, payload };
}

app.get('/api/data/health', async (_req, res) => {
  if (dataUnavailable(res)) return;
  await relayData(res, '/health', { headers: dataHeaders() }, (body) =>
    isForecastroHealth(body) ? null : 'Data : réponse health inattendue',
  );
});

app.post('/api/prediction', async (req, res) => {
  if (dataUnavailable(res)) return;
  const parsed = readMotCleBody(req.body, {
    categorie: req.body?.categorie,
    refaire: req.body?.refaire,
  });
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  await relayData(res, '/prediction', {
    method: 'POST',
    headers: dataHeaders(true),
    body: JSON.stringify(parsed.payload),
  });
});

app.post('/api/forecast', async (req, res) => {
  if (dataUnavailable(res)) return;
  const parsed = readMotCleBody(req.body, {
    categorie: req.body?.categorie,
    mode: req.body?.mode,
  });
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  await relayData(res, '/forecast', {
    method: 'POST',
    headers: dataHeaders(true),
    body: JSON.stringify(parsed.payload),
  });
});

app.get('/api/forecast/:id', async (req, res) => {
  if (dataUnavailable(res)) return;
  const id = req.params.id.trim();
  if (!id) {
    res.status(400).json({ error: 'id manquant' });
    return;
  }
  await relayData(
    res,
    `/forecast/${encodeURIComponent(id)}`,
    { headers: dataHeaders() },
    (body) =>
      body && typeof body === 'object' && 'statut' in body && 'mot_cle' in body
        ? null
        : 'Data : réponse forecast inattendue',
  );
});

// Sans DATA_AI_URL : liste des sujets du cache de Resultat (même source que la
// route /api/resultat), jamais de 503.
app.get('/api/sujets', async (_req, res) => {
  if (!DATA_AI_URL) {
    res.set('X-Resultat-Source', 'cache').json(listSujets());
    return;
  }
  await relayData(
    res,
    '/sujets',
    { headers: dataHeaders() },
    (body) => (Array.isArray(body) ? null : 'Data : réponse sujets inattendue'),
    { 'X-Resultat-Source': 'direct' },
  );
});

// Sans DATA_AI_URL : cache de Resultat réels (api/data/resultats/), 404 si absent.
// L'origine passe par l'en-tête X-Resultat-Source, jamais par le corps.
app.get('/api/resultat/:mot_cle', async (req, res) => {
  const motCle = req.params.mot_cle.trim();
  if (!motCle) {
    res.status(400).json({ error: 'mot_cle manquant' });
    return;
  }
  if (!DATA_AI_URL) {
    const cached = lookupResultat(motCle);
    if (!cached) {
      res.status(404).json({ error: resultatCacheMissText() });
      return;
    }
    res.set('X-Resultat-Source', 'cache').json(cached);
    return;
  }
  await relayData(
    res,
    `/resultat/${encodeURIComponent(motCle)}`,
    { headers: dataHeaders() },
    (body) =>
      body && typeof body === 'object' && 'sujet' in body
        ? null
        : 'Data : réponse resultat inattendue',
    { 'X-Resultat-Source': 'direct' },
  );
});

type SignalRow = {
  id: number;
  nom: string;
  famille: string;
  domaine: string;
  profil: 'durable' | 'buzz';
  confiance_pct: number;
  croissance_pct: number | null;
  statut_data: string | null;
  cc: string;
  pays: string;
  lat: number;
  lon: number;
  ce_qui_plait: string;
  veille_resume: string;
  matieres: string[];
  decollage: string;
  predit_en: string;
  verifiable_en: string;
  created_at: Date;
};

type SignalSource = { label: string; url: string };

const FENETRE_JOURS = { '7d': 7, '30d': 30, '90d': 90 } as const;

function sourcesFor(nom: string): SignalSource[] {
  const enc = encodeURIComponent(nom);
  const wiki = encodeURIComponent(nom.replace(/ /g, '_'));
  return [
    {
      label: `Wikipédia : ${nom}`,
      url: `https://en.wikipedia.org/wiki/${wiki}`,
    },
    {
      label: 'Google Trends : intérêt de recherche',
      url: `https://trends.google.com/trends/explore?date=today%2012-m&q=${enc}`,
    },
    {
      label: 'Google Actualités : articles récents',
      url: `https://news.google.com/search?q=${enc}`,
    },
  ];
}

app.get('/api/signaux', async (req, res) => {
  const profil =
    req.query.profil === undefined ? undefined : String(req.query.profil);
  if (profil !== undefined && profil !== 'durable' && profil !== 'buzz') {
    res.status(400).json({ error: 'profil invalide (durable|buzz)' });
    return;
  }

  const minRaw = req.query.min_confiance;
  const min_confiance =
    minRaw === undefined || minRaw === '' ? 50 : Number(minRaw);
  if (
    !Number.isInteger(min_confiance) ||
    min_confiance < 50 ||
    min_confiance > 100
  ) {
    res.status(400).json({ error: 'min_confiance invalide (50–100)' });
    return;
  }

  const fenetre =
    req.query.fenetre === undefined || req.query.fenetre === ''
      ? undefined
      : String(req.query.fenetre);
  if (
    fenetre !== undefined &&
    fenetre !== '7d' &&
    fenetre !== '30d' &&
    fenetre !== '90d'
  ) {
    res.status(400).json({ error: 'fenetre invalide (7d|30d|90d)' });
    return;
  }

  const q = String(req.query.q ?? '').trim();
  const clauses = ['confiance_pct >= $1'];
  const params: unknown[] = [min_confiance];

  if (profil === 'durable' || profil === 'buzz') {
    params.push(profil);
    clauses.push(`profil = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    clauses.push(`nom ILIKE $${params.length}`);
  }
  if (fenetre === '7d' || fenetre === '30d' || fenetre === '90d') {
    params.push(FENETRE_JOURS[fenetre]);
    clauses.push(
      `to_date(decollage || '01', 'YYYYMMDD') >= (CURRENT_DATE - ($${params.length}::text || ' days')::interval)`,
    );
  }

  const { rows } = await db.query<SignalRow>(
    `SELECT * FROM signaux WHERE ${clauses.join(' AND ')} ORDER BY confiance_pct DESC, id`,
    params,
  );
  res.json(rows);
});

app.get('/api/signaux/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ error: 'id invalide' });
    return;
  }
  const { rows } = await db.query<SignalRow>(
    'SELECT * FROM signaux WHERE id = $1',
    [id],
  );
  if (rows.length === 0) {
    res.status(404).json({ error: 'Signal introuvable' });
    return;
  }
  const signal = rows[0];
  res.json({ ...signal, sources: sourcesFor(signal.nom) });
});

type SuiviRow = {
  id: number;
  signal_id: number;
  created_at: Date;
};

type VeilleRow = {
  id: number;
  suivi_id: number;
  texte: string;
  created_at: Date;
};

const SUIVI_SELECT = `
  SELECT
    s.id,
    s.signal_id,
    s.created_at,
    EXISTS (
      SELECT 1 FROM veilles v WHERE v.suivi_id = s.id
    ) AS has_veille,
    to_jsonb(sig) AS signal
  FROM suivis s
  JOIN signaux sig ON sig.id = s.signal_id
`;

function parsePositiveId(raw: unknown): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id >= 1 ? id : null;
}

async function getSuiviById(id: number) {
  const { rows } = await db.query(`${SUIVI_SELECT} WHERE s.id = $1`, [id]);
  return rows[0] as
    | {
        id: number;
        signal_id: number;
        created_at: Date;
        has_veille: boolean;
        signal: SignalRow;
      }
    | undefined;
}

async function ensureSuiviForSignal(signalId: number) {
  const existing = await db.query(`${SUIVI_SELECT} WHERE s.signal_id = $1`, [
    signalId,
  ]);
  if (existing.rows[0])
    return existing.rows[0] as Awaited<ReturnType<typeof getSuiviById>>;

  const signal = await db.query<SignalRow>(
    'SELECT id FROM signaux WHERE id = $1',
    [signalId],
  );
  if (signal.rows.length === 0) return undefined;

  const inserted = await db.query<SuiviRow>(
    'INSERT INTO suivis (signal_id) VALUES ($1) RETURNING id, signal_id, created_at',
    [signalId],
  );
  return getSuiviById(inserted.rows[0].id);
}

async function createVeilleForSuivi(
  suivi: NonNullable<Awaited<ReturnType<typeof getSuiviById>>>,
): Promise<
  VeilleRow & {
    source: AiSource;
    model: string | null;
    generated_at: string;
    suggestions?: string[];
    persisted: boolean;
  }
> {
  const sig = suivi.signal;
  const prompt = veilleUserPrompt(sig);
  const answer = await resolveAi('veille', sig.nom, prompt, VEILLE_SYSTEM);
  if (!answer.hit) {
    return {
      id: 0,
      suivi_id: suivi.id,
      texte: answer.text,
      created_at: new Date(answer.generated_at),
      source: answer.source,
      model: answer.model,
      generated_at: answer.generated_at,
      suggestions: answer.suggestions,
      persisted: false,
    };
  }
  const { rows } = await db.query<VeilleRow>(
    `INSERT INTO veilles (suivi_id, texte)
     VALUES ($1, $2)
     RETURNING id, suivi_id, texte, created_at`,
    [suivi.id, answer.text],
  );
  return {
    ...rows[0],
    source: answer.source,
    model: answer.model,
    generated_at: answer.generated_at,
    persisted: true,
  };
}

app.get('/api/suivis', async (_req, res) => {
  const { rows } = await db.query(
    `${SUIVI_SELECT} ORDER BY s.created_at DESC, s.id DESC`,
  );
  res.json(rows);
});

app.post('/api/suivis', async (req, res) => {
  const signal_id = parsePositiveId(req.body?.signal_id);
  if (signal_id == null) {
    res.status(400).json({ error: 'signal_id manquant' });
    return;
  }

  const existing = await db.query<SignalRow>(
    'SELECT id FROM signaux WHERE id = $1',
    [signal_id],
  );
  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Signal introuvable' });
    return;
  }

  try {
    const inserted = await db.query<SuiviRow>(
      'INSERT INTO suivis (signal_id) VALUES ($1) RETURNING id, signal_id, created_at',
      [signal_id],
    );
    const row = await getSuiviById(inserted.rows[0].id);
    res.status(201).json(row);
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code: string }).code === '23505'
    ) {
      res.status(409).json({ error: 'Signal déjà suivi' });
      return;
    }
    throw error;
  }
});

app.delete('/api/suivis/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (id == null) {
    res.status(400).json({ error: 'id invalide' });
    return;
  }
  const { rowCount } = await db.query('DELETE FROM suivis WHERE id = $1', [id]);
  if (!rowCount) {
    res.status(404).json({ error: 'Suivi introuvable' });
    return;
  }
  res.status(204).end();
});

app.post('/api/suivis/:id/veille', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (id == null) {
    res.status(400).json({ error: 'id invalide' });
    return;
  }
  const suivi = await getSuiviById(id);
  if (!suivi) {
    res.status(404).json({ error: 'Suivi introuvable' });
    return;
  }
  try {
    const veille = await createVeilleForSuivi(suivi);
    res.status(veille.persisted ? 201 : 200).json(veille);
  } catch (error) {
    res.status(aiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'IA indisponible',
    });
  }
});

app.get('/api/suivis/:id/veilles', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (id == null) {
    res.status(400).json({ error: 'id invalide' });
    return;
  }
  const suivi = await db.query('SELECT id FROM suivis WHERE id = $1', [id]);
  if (suivi.rows.length === 0) {
    res.status(404).json({ error: 'Suivi introuvable' });
    return;
  }
  const { rows } = await db.query<VeilleRow>(
    `SELECT id, suivi_id, texte, created_at
     FROM veilles
     WHERE suivi_id = $1
     ORDER BY created_at DESC, id DESC`,
    [id],
  );
  res.json(rows);
});

type AgentSignal = Pick<
  SignalRow,
  | 'id'
  | 'nom'
  | 'famille'
  | 'domaine'
  | 'profil'
  | 'confiance_pct'
  | 'pays'
  | 'ce_qui_plait'
  | 'veille_resume'
  | 'matieres'
>;

const AGENT_STOPWORDS = new Set([
  'les',
  'des',
  'une',
  'pour',
  'avec',
  'sans',
  'dans',
  'sur',
  'par',
  'est',
  'sont',
  'etre',
  'avoir',
  'fait',
  'faut',
  'plus',
  'moins',
  'tres',
  'tout',
  'tous',
  'toute',
  'toutes',
  'quel',
  'quelle',
  'quels',
  'quelles',
  'qui',
  'que',
  'quoi',
  'dont',
  'ou',
  'comme',
  'cette',
  'cet',
  'ces',
  'mon',
  'ton',
  'son',
  'nos',
  'vos',
  'leur',
  'tendance',
  'tendances',
  'durable',
  'durables',
  'buzz',
  'signal',
  'signaux',
  'sure',
  'sures',
  'sur',
  'fiable',
  'fiables',
  'minimum',
  'maximum',
  'eviter',
  'lie',
  'liee',
  'lies',
  'liees',
  'aux',
  'moi',
  'donne',
  'montre',
  'liste',
  'trouve',
  'cherche',
  'pourquoi',
  'comment',
  'explique',
  'compare',
]);

const AGENT_SYNONYMS: Record<string, string[]> = {
  confiserie: ['desserts', 'sucre', 'biscuit', 'chocolat', 'bonbon'],
  confiseries: ['desserts', 'sucre', 'biscuit', 'chocolat', 'bonbon'],
  patisserie: ['desserts', 'brioche', 'gateau', 'biscuit'],
  patisseries: ['desserts', 'brioche', 'gateau', 'biscuit'],
  gateau: ['desserts'],
  gateaux: ['desserts'],
  dessert: ['desserts'],
  boisson: ['boissons'],
  parfum: ['parfum', 'olfactif'],
  parfums: ['parfum', 'olfactif'],
  fragrance: ['parfum', 'olfactif'],
  epice: ['epices'],
  fruit: ['fruits'],
  graine: ['graines', 'noix'],
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function selectAgentSignals(
  message: string,
  signaux: AgentSignal[],
): AgentSignal[] {
  const normMsg = normalizeText(message);
  const named = signaux.filter((s) => normMsg.includes(normalizeText(s.nom)));
  if (named.length > 0) return named.slice(0, 5);

  const wantsBuzz = /\bbuzz\b/.test(normMsg);
  const wantsDurable =
    !wantsBuzz &&
    /\b(tendance|tendances|durable|durables|sure|sures|fiable|fiables)\b/.test(
      normMsg,
    );
  const pctMatch = message.match(/\b(\d{2,3})\s*%/);
  const minPct = pctMatch ? Number(pctMatch[1]) : null;

  let pool = signaux;
  if (wantsBuzz) {
    pool = pool.filter((s) => s.profil === 'buzz');
  } else if (wantsDurable) {
    pool = pool.filter((s) => s.profil === 'durable');
  }
  if (minPct != null && Number.isFinite(minPct)) {
    const filtered = pool.filter((s) => s.confiance_pct >= minPct);
    if (filtered.length > 0) pool = filtered;
  }
  if (pool.length === 0) pool = signaux;

  const rawTokens = normMsg
    .split(' ')
    .filter(
      (t) => t.length >= 3 && !/^\d+$/.test(t) && !AGENT_STOPWORDS.has(t),
    );

  const expanded = new Set<string>();
  for (const token of rawTokens) {
    expanded.add(token);
    for (const syn of AGENT_SYNONYMS[token] ?? []) {
      expanded.add(syn);
    }
  }

  const wantsSingle =
    /\b(la plus|le plus|meilleure?|numero 1|un seul|une seule)\b/.test(normMsg);
  const limit = wantsSingle ? 1 : 3;

  const byConfidence = (a: AgentSignal, b: AgentSignal) =>
    b.confiance_pct - a.confiance_pct || a.id - b.id;

  if (expanded.size === 0) {
    return [...pool].sort(byConfidence).slice(0, limit);
  }

  const scoreRows = (rows: AgentSignal[]) => {
    const scored = rows
      .map((s) => {
        const primary = normalizeText(
          `${s.nom} ${s.ce_qui_plait} ${(s.matieres ?? []).join(' ')}`,
        );
        const secondary = normalizeText(
          `${s.famille} ${s.domaine} ${s.pays} ${s.veille_resume}`,
        );
        let score = 0;
        for (const token of expanded) {
          if (primary.includes(token)) score += 3;
          else if (secondary.includes(token)) score += 1;
        }
        return { signal: s, score };
      })
      .filter((item) => item.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.signal.confiance_pct - a.signal.confiance_pct ||
          a.signal.id - b.signal.id,
      );

    if (scored.length === 0) return [];
    const maxScore = scored[0].score;
    return scored
      .filter((item) => item.score === maxScore)
      .map((item) => item.signal);
  };

  const scoredPool = scoreRows(pool);
  if (scoredPool.length > 0) return scoredPool.slice(0, limit);

  const scoredAll = scoreRows(signaux);
  if (scoredAll.length > 0) return scoredAll.slice(0, limit);

  return [...pool].sort(byConfidence).slice(0, limit);
}

function formatSignalsForPrompt(rows: AgentSignal[]): string {
  return rows
    .map((s, idx) => {
      const profilLabel = s.profil === 'durable' ? 'tendance durable' : 'buzz';
      const matieres = Array.isArray(s.matieres)
        ? s.matieres.slice(0, 3).join(', ')
        : '';
      return `${idx + 1}. ${s.nom} (${profilLabel}, confiance ${s.confiance_pct} %, ${s.famille}, ${s.pays}) : ${s.ce_qui_plait}. Matières : ${matieres}.`;
    })
    .join('\n');
}

app.post('/api/agent/message', async (req, res) => {
  const message = String(req.body?.message ?? '').trim();
  if (!message) {
    res.status(400).json({ error: 'message manquant' });
    return;
  }
  const contextId = parsePositiveId(req.body?.signal_id);

  const { rows: signaux } = await db.query<AgentSignal>(
    `SELECT id, nom, famille, domaine, profil, confiance_pct, pays,
            ce_qui_plait, veille_resume, matieres
     FROM signaux
     ORDER BY length(nom) DESC, id`,
  );
  const low = message.toLowerCase();
  const normMsg = normalizeText(message);
  const named = signaux.find((s) => normMsg.includes(normalizeText(s.nom)));
  const contextSignal = contextId
    ? signaux.find((s) => s.id === contextId)
    : undefined;
  const veilleTarget = named ?? contextSignal;
  const wantsVeille =
    /\b(veille|veilles|surveill\w*|suivre|suivi\w*|epingle\w*)\b|^suis\b|\bsuis\s+(ce|cette|le|la|l|un|une)\b/.test(
      normMsg,
    );

  try {
    if (wantsVeille) {
      if (!veilleTarget) {
        res.json({
          reply:
            'Sur quel signal ? Clique sur un point du globe, puis redemande-moi.',
          action: null,
          ...ruleMeta(),
        });
        return;
      }
      const suivi = await ensureSuiviForSignal(veilleTarget.id);
      if (!suivi) {
        res.status(404).json({ error: 'Signal introuvable' });
        return;
      }
      if (suivi.has_veille) {
        res.json({
          reply: `La veille est déjà active sur ${veilleTarget.nom}. Je te remonte chaque nouvelle info dès qu’elle paraît.`,
          action: {
            type: 'focus' as const,
            signal_id: veilleTarget.id,
            suivi_id: suivi.id,
          },
          ...ruleMeta(),
        });
        return;
      }
      const veille = await createVeilleForSuivi(suivi);
      res.json({
        reply: veille.persisted
          ? `C’est fait : veille activée sur ${veilleTarget.nom}. Je surveille articles, lancements de produits et recherches, et je te préviens dès que la tendance bouge.`
          : veille.texte,
        suggestions: veille.suggestions,
        source: veille.source,
        model: veille.model,
        generated_at: veille.generated_at,
        action: veille.persisted
          ? {
              type: 'veille' as const,
              signal_id: veilleTarget.id,
              suivi_id: suivi.id,
              veille,
            }
          : null,
      });
      return;
    }

    const isDirectLookup =
      named != null &&
      !low.includes('?') &&
      !/\b(pourquoi|comment|explique|compare|detail|resume|origine|matiere)\b/.test(
        normMsg,
      ) &&
      normMsg.split(' ').length <= 5;

    if (isDirectLookup) {
      const profilLabel =
        named.profil === 'durable' ? 'tendance durable' : 'buzz';
      res.json({
        reply: `${named.nom} : ${profilLabel} selon le modèle, à ${named.confiance_pct} % de confiance. Je l’ai affiché sur le globe.`,
        action: { type: 'focus' as const, signal_id: named.id },
        ...ruleMeta(),
      });
      return;
    }

    const relevant = selectAgentSignals(message, signaux);
    const contextBlock = formatSignalsForPrompt(relevant);
    const systemPrompt = `${AGENT_SYSTEM}\n\nSignaux disponibles :\n${contextBlock}`;
    const answer = await resolveAi('agent', message, message, systemPrompt);
    const reply = answer.text;

    const normReply = normalizeText(reply);
    const mentionedInReply =
      relevant.find((s) => normReply.includes(normalizeText(s.nom))) ??
      signaux.find((s) => normReply.includes(normalizeText(s.nom)));
    const focusTarget =
      named ??
      mentionedInReply ??
      (relevant.length === 1 ? relevant[0] : undefined);

    res.json({
      reply,
      suggestions: answer.suggestions,
      source: answer.source,
      model: answer.model,
      generated_at: answer.generated_at,
      action:
        answer.hit && focusTarget
          ? { type: 'focus' as const, signal_id: focusTarget.id }
          : null,
    });
  } catch (error) {
    res.status(aiErrorStatus(error)).json({
      error: error instanceof Error ? error.message : 'IA indisponible',
    });
  }
});

// Architecture A : l'API sert aussi le front construit (vite build → web/dist).
// En dev, Vite sert le front ; web/dist n'existe souvent pas → on ne monte rien.
if (existsSync(webDist)) {
  app.use(express.static(webDist, { index: false }));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(webDist, 'index.html'));
  });
}

// Sans adresse, Node écoute sur toutes les interfaces : joignable hors du conteneur
app.listen(PORT, () => console.log(`API sur http://localhost:${PORT}`));
