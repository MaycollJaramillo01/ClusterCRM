import knexFactory from 'knex';
import { config } from '../config.js';

export const db = knexFactory({
  client: 'pg',
  connection: {
    connectionString: config.databaseUrl,
    ssl: { rejectUnauthorized: false },
  },
  pool: { min: 0, max: 10 },
});
