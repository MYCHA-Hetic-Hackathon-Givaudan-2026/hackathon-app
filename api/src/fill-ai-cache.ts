/**
 * Remplit api/data/ai-cache.json en appelant le modèle configuré (AI_BASE_URL).
 * Les textes ne sont pas rédigés à la main. Relu ensuite en PR.
 *
 *   npm run build --workspace=api && node api/dist/fill-ai-cache.js
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  AGENT_SYSTEM,
  cacheKey,
  DEMO_AGENT_INPUTS,
  DEMO_VEILLE_NOMS,
  PROMPT_VERSION,
  VEILLE_SYSTEM,
  veilleUserPrompt,
  type CacheEntry,
} from './ai-cache.js';

type SignalLite = {
  nom: string;
  famille: string;
  domaine: string;
  profil: string;
  confiance_pct: number;
  pays: string;
  ce_qui_plait: string;
  matieres: string[] | null;
};

const here = path.dirname(fileURLToPath(import.meta.url));

async function ask(question: string, system: string): Promise<string> {
  const base = process.env.AI_BASE_URL?.replace(/\/$/, '');
  const model = process.env.AI_MODEL;
  if (!base || !model) {
    throw new Error(
      'AI_BASE_URL et AI_MODEL sont requis pour remplir le cache',
    );
  }
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.AI_API_KEY ?? ''}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: question },
      ],
      max_tokens: 220,
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!response.ok) {
    throw new Error(`IA : ${response.status} ${await response.text()}`);
  }
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('IA : réponse vide');
  return content;
}

function formatSignals(rows: SignalLite[]): string {
  return rows
    .map((s, idx) => {
      const profil = s.profil === 'durable' ? 'tendance durable' : 'buzz';
      const matieres = Array.isArray(s.matieres)
        ? s.matieres.slice(0, 3).join(', ')
        : '';
      return `${idx + 1}. ${s.nom} (${profil}, confiance ${s.confiance_pct} %, ${s.famille}, ${s.pays}) : ${s.ce_qui_plait}. Matières : ${matieres}.`;
    })
    .join('\n');
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const model = process.env.AI_MODEL;
  if (!databaseUrl || !model) {
    throw new Error('DATABASE_URL et AI_MODEL sont requis');
  }
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  const { rows } = await client.query<SignalLite>(
    `SELECT nom, famille, domaine, profil, confiance_pct, pays, ce_qui_plait, matieres
     FROM signaux
     ORDER BY confiance_pct DESC, nom`,
  );
  await client.end();
  if (rows.length === 0) throw new Error('Aucun signal en base');

  const system = `${AGENT_SYSTEM}\n\nSignaux disponibles :\n${formatSignals(rows)}`;
  const entries: Record<string, CacheEntry> = {};
  const now = () => new Date().toISOString();

  for (const input of DEMO_AGENT_INPUTS) {
    const text = await ask(input, system);
    const generated_at = now();
    entries[cacheKey('agent', input, model, PROMPT_VERSION)] = {
      kind: 'agent',
      input,
      text,
      generated_at,
    };
    console.log('agent', input);
  }

  for (const nom of DEMO_VEILLE_NOMS) {
    const sig = rows.find((row) => row.nom === nom);
    if (!sig) throw new Error(`Signal absent : ${nom}`);
    const text = await ask(veilleUserPrompt(sig), VEILLE_SYSTEM);
    const generated_at = now();
    entries[cacheKey('veille', nom, model, PROMPT_VERSION)] = {
      kind: 'veille',
      input: nom,
      text,
      generated_at,
    };
    console.log('veille', nom);
  }

  const out = {
    prompt_version: PROMPT_VERSION,
    model,
    entries,
  };
  const file = path.join(here, '../data/ai-cache.json');
  writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log('écrit', file, Object.keys(entries).length, 'entrées');
}

const isDirect =
  process.argv[1] != null &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirect) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
