import 'dotenv/config';
import { PGlite } from '@electric-sql/pglite';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { betterAuth } from 'better-auth/minimal';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/server/db/schema';
import { eq } from 'drizzle-orm';

const { DATABASE_URL, ORIGIN, BETTER_AUTH_SECRET } = process.env;

const DEFAULT_PASSWORD = '12345678';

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
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: false
	}
});

type Role = 'manager' | 'personel';

type SeedUser = {
	name: string;
	email: string;
	role: Role;
};

const SEED_USERS: SeedUser[] = [
	{ name: 'Ayşegül', email: 'mudur@molatakip.com', role: 'manager' },
	{ name: 'Ali', email: 'ali@molatakip.com', role: 'personel' },
	{ name: 'Deniz', email: 'deniz@molatakip.com', role: 'personel' },
	{ name: 'Yağmur', email: 'yagmur@molatakip.com', role: 'personel' }
];

async function seedUser({ name, email, role }: SeedUser) {
	const [existing] = await db
		.select({ id: schema.user.id, role: schema.user.role })
		.from(schema.user)
		.where(eq(schema.user.email, email))
		.limit(1);

	if (existing) {
		if (existing.role !== role) {
			await db.update(schema.user).set({ role }).where(eq(schema.user.id, existing.id));
			console.log(`Rol güncellendi: ${email} -> ${role}`);
		} else {
			console.log(`Zaten var, atlandı: ${email}`);
		}
		return;
	}

	await auth.api.signUpEmail({
		body: { name, email, password: DEFAULT_PASSWORD }
	});

	await db
		.update(schema.user)
		.set({ role, emailVerified: true })
		.where(eq(schema.user.email, email));

	console.log(`Oluşturuldu: ${email} (${role})`);
}

export async function seed() {
	for (const u of SEED_USERS) {
		await seedUser(u);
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
