import { dev } from '$app/env';
import { DATABASE_URL } from '$app/env/private';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const PGLITE_DATA_DIR = './.local-pgdata';

export type Database = PgliteDatabase<typeof schema> | PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
	__pgliteClient?: PGlite;
	__db?: Database;
};

function createDb(): Database {
	if (dev || !DATABASE_URL) {
		const client = (globalForDb.__pgliteClient ??= new PGlite(PGLITE_DATA_DIR));
		return drizzlePglite(client, { schema });
	}

	const client = postgres(DATABASE_URL);
	return drizzlePostgres(client, { schema });
}

export const db: Database = (globalForDb.__db ??= createDb());
