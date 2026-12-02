import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const initDir = join(root, 'db/init');

function loadEnvFile(filePath, override = false) {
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

loadEnvFile(join(root, 'api/.env'));
// Neon : .env.local (DATABASE_URL pooled + DATABASE_URL_UNPOOLED direct)
loadEnvFile(join(root, '.env.local'), true);

// Migrations / init : URL directe (pas -pooler), recommandation Neon.
const databaseUrl =
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL ??
  'postgres://app:app@db:5432/app';

function clientConfig(connectionString) {
  const isNeon = /\.neon\.tech\b/i.test(connectionString);
  const needsSsl =
    isNeon ||
    /[?&]sslmode=require\b/i.test(connectionString) ||
    process.env.PGSSLMODE === 'require';
  return {
    connectionString,
    ...(!isNeon && needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const client = new pg.Client(clientConfig(databaseUrl));

function unique(values) {
  return [...new Set(values)];
}

function scriptEffects(sql) {
  const creates = unique(
    [
      ...sql.matchAll(
        /\bCREATE TABLE(?:\s+IF NOT EXISTS)?\s+(?:public\.)?([a-zA-Z_]\w*)/gi,
      ),
    ].map((match) => match[1].toLowerCase()),
  );
  const inserts = unique(
    [...sql.matchAll(/\bINSERT INTO\s+(?:public\.)?([a-zA-Z_]\w*)/gi)].map(
      (match) => match[1].toLowerCase(),
    ),
  );
  const insertAt = sql.search(/^\s*INSERT INTO\b/im);
  return {
    creates,
    inserts,
    insertSql: insertAt >= 0 ? sql.slice(insertAt) : null,
  };
}

async function relationExists(name) {
  const { rows } = await client.query(
    'SELECT to_regclass($1) IS NOT NULL AS ok',
    [`public.${name}`],
  );
  return rows[0].ok;
}

async function hasRows(name) {
  const { rows } = await client.query(
    `SELECT EXISTS (SELECT 1 FROM ${name}) AS ok`,
  );
  return rows[0].ok;
}

async function coverage(effects) {
  for (const table of effects.creates) {
    if (!(await relationExists(table))) return 'schema';
  }
  for (const table of effects.inserts) {
    if (!(await relationExists(table))) return 'schema';
    if (!(await hasRows(table))) return 'data';
  }
  if (effects.creates.length === 0 && effects.inserts.length === 0) {
    return 'untracked';
  }
  return 'ready';
}

async function apply(sql, filename) {
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query(
      `INSERT INTO init_scripts (filename) VALUES ($1)
       ON CONFLICT (filename) DO NOTHING`,
      [filename],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

const files = (await readdir(initDir))
  .filter((name) => name.endsWith('.sql'))
  .sort();

await client.connect();
try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS init_scripts (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const { rows: recordedRows } = await client.query(
    'SELECT filename FROM init_scripts',
  );
  const recorded = new Set(recordedRows.map((row) => row.filename));
  let applied = 0;

  for (const filename of files) {
    const sql = await readFile(join(initDir, filename), 'utf8');
    const effects = scriptEffects(sql);
    const missing = await coverage(effects);

    if (missing === 'ready') {
      if (!recorded.has(filename)) {
        await client.query(
          'INSERT INTO init_scripts (filename) VALUES ($1) ON CONFLICT DO NOTHING',
          [filename],
        );
      }
      continue;
    }

    if (missing === 'untracked' && recorded.has(filename)) continue;

    const statement =
      missing === 'data' && effects.insertSql ? effects.insertSql : sql;
    const reason = missing === 'data' ? 'données absentes' : 'schéma absent';
    console.log(`db : ${filename} (${reason})`);
    await apply(statement, filename);
    applied += 1;
  }

  console.log(
    applied === 0
      ? 'db : schéma et données à jour'
      : `db : ${applied} script(s) appliqué(s)`,
  );
} finally {
  await client.end();
}
