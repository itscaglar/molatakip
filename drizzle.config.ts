import { defineConfig } from 'drizzle-kit';

const databaseUrl = process.env.DATABASE_URL;

export default databaseUrl
	? defineConfig({
			schema: './src/lib/server/db/schema.ts',
			dialect: 'postgresql',
			dbCredentials: { url: databaseUrl },
			verbose: true,
			strict: true
		})
	: defineConfig({
			schema: './src/lib/server/db/schema.ts',
			dialect: 'postgresql',
			driver: 'pglite',
			dbCredentials: { url: './.local-pgdata' },
			verbose: true,
			strict: true
		});
