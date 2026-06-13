// Importa el dump de la v1 (db/_full-database.json o db-export/) a Neon.
// Idempotente: upsert por id. Uso: npm run db:import [-- ruta/al/export]
import fs from 'node:fs';
import path from 'node:path';
import { db } from './knex.js';
import { migrate } from './migrate.js';
import { KNOWN_COLLECTIONS } from './records.js';

const TABLE_COLUMNS_CACHE = {};
async function tableColumns(table) {
  if (!TABLE_COLUMNS_CACHE[table]) {
    TABLE_COLUMNS_CACHE[table] = Object.keys(await db(table).columnInfo());
  }
  return TABLE_COLUMNS_CACHE[table];
}

function findExportDir() {
  const candidates = [
    process.argv[2],
    path.resolve(process.cwd(), 'db-export'),
    path.resolve(process.cwd(), 'db'),
    path.resolve(process.cwd(), '..', '..', '..', 'db'), // worktree → repo raíz
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, '_full-database.json'))) return dir;
  }
  throw new Error('No se encontró el export (_full-database.json). Pasa la ruta como argumento.');
}

function prepareRow(columns, record) {
  const row = {};
  const extra = {};
  for (const [key, value] of Object.entries(record)) {
    if (columns.includes(key) && key !== 'extra') {
      row[key] = value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
    } else {
      extra[key] = value;
    }
  }
  if (Object.keys(extra).length) row.extra = JSON.stringify(extra);
  return row;
}

async function run() {
  await migrate();
  const dir = findExportDir();
  console.log(`Importando desde: ${dir}`);
  const full = JSON.parse(fs.readFileSync(path.join(dir, '_full-database.json'), 'utf8'));

  for (const collection of KNOWN_COLLECTIONS) {
    const records = full[collection];
    if (!Array.isArray(records) || records.length === 0) {
      console.log(`- ${collection}: 0 registros, omitido`);
      continue;
    }
    const columns = await tableColumns(collection);
    const rows = records
      .filter((r) => r && r.id)
      .map((r) => prepareRow(columns, r));
    // upsert por lotes
    const chunkSize = 200;
    for (let i = 0; i < rows.length; i += chunkSize) {
      await db(collection).insert(rows.slice(i, i + chunkSize)).onConflict('id').merge();
    }
    console.log(`✔ ${collection}: ${rows.length} registros importados`);
  }
}

run()
  .then(() => db.destroy())
  .then(() => console.log('Importación completa.'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
