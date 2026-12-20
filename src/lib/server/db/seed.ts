import { PGlite } from '@electric-sql/pglite';
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import {
	getIstanbulWorkDate,
	STORE_NAME,
	TOTAL_BUFFER_MINUTES,
	type UserRole
} from '../src/lib/breaks.ts';
import * as schema from '../src/lib/server/db/schema.ts';

try {
	process.loadEnvFile('.env');
} catch {
	// .env file is optional in local and production environments
}

const PGLITE_DATA_DIR = './.local-pgdata';
const DEV_PASSWORD = 'MolaTakip2026!';
const DEFAULT_QR_CODE = 'KIZILAY-MOLA-01';
const DEFAULT_QR_LABEL = 'Kızılay Şubesi - Mola Alanı';

interface SeedUserDefinition {
	id: string;
	name: string;
	email: string;
	role: UserRole;
}

const SEED_USERS: readonly SeedUserDefinition[] = [
	{
		id: 'seed-user-manager',
		name: 'Ahmet Yılmaz',
		email: 'manager@molatakip.com',
		role: 'manager'
	},
	{
		id: 'seed-user-ayse',
		name: 'Ayşe Demir',
		email: 'ayse@molatakip.com',
		role: 'employee'
	},
	{
		id: 'seed-user-mehmet',
		name: 'Mehmet Kaya',
		email: 'mehmet@molatakip.com',
		role: 'employee'
	},
	{
		id: 'seed-user-zeynep',
		name: 'Zeynep Çelik',
		email: 'zeynep@molatakip.com',
		role: 'employee'
	},
	{
		id: 'seed-user-emre',
		name: 'Emre Şahin',
		email: 'emre@molatakip.com',
		role: 'employee'
	}
];

type SeedDb = PgliteDatabase<typeof schema>;

function connectDatabase(): { db: SeedDb; close: () => Promise<void>; mode: string } {
	const databaseUrl = process.env.DATABASE_URL;

	if (databaseUrl) {
		const client = postgres(databaseUrl);
		const db = drizzlePostgres(client, { schema }) as unknown as SeedDb;
		return {
			db,
			mode: 'postgres',
			close: async () => {
				await client.end();
			}
		};
	}

	const client = new PGlite(PGLITE_DATA_DIR);
	const db = drizzlePglite(client, { schema });
	return {
		db,
		mode: `pglite (${PGLITE_DATA_DIR})`,
		close: async () => {
			await client.close();
		}
	};
}

async function seed(): Promise<void> {
	const { db, close, mode } = connectDatabase();
	const now = new Date();
	const workDate = getIstanbulWorkDate(now);

	try {
		console.log(`[seed] Connected using ${mode}`);
		console.log(`[seed] Seeding "${STORE_NAME}" for work date ${workDate}...`);

		const hashedPassword = await hashPassword(DEV_PASSWORD);
		const userIdByEmail = new Map<string, string>();

		for (const seedUser of SEED_USERS) {
			const [existingUser] = await db
				.select({ id: schema.user.id })
				.from(schema.user)
				.where(eq(schema.user.email, seedUser.email))
				.limit(1);

			let userId: string;
			if (existingUser) {
				userId = existingUser.id;
			} else {
				await db.insert(schema.user).values({
					id: seedUser.id,
					name: seedUser.name,
					email: seedUser.email,
					emailVerified: true,
					role: seedUser.role,
					createdAt: now,
					updatedAt: now
				});
				userId = seedUser.id;
			}

			userIdByEmail.set(seedUser.email, userId);

			const [existingAccount] = await db
				.select({ id: schema.account.id })
				.from(schema.account)
				.where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, 'credential')))
				.limit(1);

			if (!existingAccount) {
				await db.insert(schema.account).values({
					id: `seed-account-${seedUser.id}`,
					accountId: userId,
					providerId: 'credential',
					userId,
					password: hashedPassword,
					createdAt: now,
					updatedAt: now
				});
			}
		}

		const [existingQr] = await db
			.select({ id: schema.qrPoints.id })
			.from(schema.qrPoints)
			.where(eq(schema.qrPoints.code, DEFAULT_QR_CODE))
			.limit(1);

		let qrPointId: string;
		if (existingQr) {
			qrPointId = existingQr.id;
		} else {
			qrPointId = 'seed-qr-kizilay-01';
			await db.insert(schema.qrPoints).values({
				id: qrPointId,
				label: DEFAULT_QR_LABEL,
				code: DEFAULT_QR_CODE,
				isActive: true,
				createdAt: now
			});
		}

		const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

		const ayseId = userIdByEmail.get('ayse@molatakip.com')!;
		const mehmetId = userIdByEmail.get('mehmet@molatakip.com')!;
		const zeynepId = userIdByEmail.get('zeynep@molatakip.com')!;

		await db
			.insert(schema.breaks)
			.values([
				{
					// Completed on-time: 14 min elapsed <= 15 + 2 min allowed
					id: `seed-break-ontime-${workDate}`,
					userId: ayseId,
					qrPointId,
					durationMinutes: 15,
					bufferMinutes: TOTAL_BUFFER_MINUTES,
					startedAt: minutesAgo(90),
					endedAt: minutesAgo(76),
					status: 'completed',
					workDate
				},
				{
					// Completed late: 21 min elapsed > 15 + 2 min allowed (4 min late)
					id: `seed-break-late-${workDate}`,
					userId: mehmetId,
					qrPointId,
					durationMinutes: 15,
					bufferMinutes: TOTAL_BUFFER_MINUTES,
					startedAt: minutesAgo(60),
					endedAt: minutesAgo(39),
					status: 'late',
					workDate
				},
				{
					// Currently active: started 6 min ago (9 min base + 2 min buffer remaining)
					id: `seed-break-active-${workDate}`,
					userId: zeynepId,
					qrPointId,
					durationMinutes: 15,
					bufferMinutes: TOTAL_BUFFER_MINUTES,
					startedAt: minutesAgo(6),
					endedAt: null,
					status: 'active',
					workDate
				}
			])
			.onConflictDoNothing({ target: schema.breaks.id });

		console.log('');
		console.log(`[seed] Done! Test accounts for "${STORE_NAME}" (password: ${DEV_PASSWORD}):`);
		console.log('  Manager : manager@molatakip.com (Ahmet Yılmaz)');
		console.log('  Employee: ayse@molatakip.com    (Ayşe Demir — completed on-time break)');
		console.log('  Employee: mehmet@molatakip.com  (Mehmet Kaya — completed late break)');
		console.log('  Employee: zeynep@molatakip.com  (Zeynep Çelik — currently active break)');
		console.log('  Employee: emre@molatakip.com    (Emre Şahin — no active break, ready to start)');
		console.log(`  Active QR Code: ${DEFAULT_QR_CODE} ("${DEFAULT_QR_LABEL}")`);
		console.log('');
	} finally {
		await close();
	}
}

await seed();
