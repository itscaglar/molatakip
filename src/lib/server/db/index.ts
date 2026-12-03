import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import postgres from 'postgres';
import { PGlite } from '@electric-sql/pglite';
import * as schema from './schema';
import { DATABASE_URL } from '$app/env/private';
import { building } from '$app/env';

function createDb() {
	if (!DATABASE_URL) {
		if (!building && process.env.NODE_ENV === 'production')
			throw new Error('DATABASE_URL is not set in PRODUCTION');

		const client = new PGlite('./.local-pgdata');
		return drizzlePglite(client, { schema });
	}

	const client = postgres(DATABASE_URL);
	return drizzlePg(client, { schema });
}

export const db = createDb();
