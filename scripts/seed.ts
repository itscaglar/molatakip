import('dotenv/config');
import { PGlite } from '@electric-sql/pglite';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth } from 'better-auth/minimal';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/server/db/schema';
import { eq } from 'drizzle-orm';

const { DATABASE_URL, ORIGIN, BETTER_AUTH_SECRET } = process.env;

function createDb() {
	if (!DATABASE_URL) {
		if (process.env.NODE_ENV === 'production')
			throw new Error('DATABASE_URL is not set in PRODUCTION');

		const client = new PGlite('./.local-pgdata');
		return drizzlePglite(client, { schema });
	}

	const client = postgres(DATABASE_URL);
	return drizzlePg(client, { schema });
}

const db = createDb();
const auth = betterAuth({
	baseURL: ORIGIN,
	secret: BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'pg' }),
	emailAndPassword: { enabled: true, requireEmailVerification: false }
});

function generatePassword(length = 16): string {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
	const randomValues = new Uint32Array(length);
	crypto.getRandomValues(randomValues);

	return Array.from(randomValues, (val) => chars[val % chars.length]).join('');
}

const SUDO_NAME = process.env.SEED_SUDO_NAME ?? 'Baş Yönetici';
const SUDO_EMAIL = process.env.SEED_SUDO_EMAIL ?? 'sistem@molatakip.com';
const SUDO_PASS = process.env.SEED_SUDO_PASS ?? generatePassword();

export async function seed() {
	const [existingByEmail] = await db
		.select({ id: schema.user.id, role: schema.user.role })
		.from(schema.user)
		.where(eq(schema.user.email, SUDO_EMAIL))
		.limit(1);

	if (existingByEmail) {
		if (existingByEmail.role !== 'admin') {
			await db
				.update(schema.user)
				.set({ role: 'admin' })
				.where(eq(schema.user.id, existingByEmail.id));
		}
		return existingByEmail;
	}

	const created = await auth.api.signUpEmail({
		body: {
			name: SUDO_NAME,
			email: SUDO_EMAIL,
			password: SUDO_PASS,
		},
	});

	await db
		.update(schema.user)
		.set({ role: 'admin', emailVerified: true })
		.where(eq(schema.user.email, SUDO_EMAIL));

	if (!process.env.SEED_SUDO_PASS) {
		console.log(`Generated sudo admin (${SUDO_EMAIL}) password: ${SUDO_PASS}`);
	}
}

seed()
	.then(() => {
		console.log('Seed başarılı');
		process.exit(0);
	})
	.catch((err) => {
		console.error('Seed başarısız:', err);
		process.exit(1);
	});
