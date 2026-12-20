import crypto from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import type { AuthUser } from '#lib/server/auth.ts';
import { db } from '#lib/server/db/index.ts';
import { breaks, qrPoints, user, type QrPointRow } from '#lib/server/db/schema.ts';
import {
	TOTAL_BUFFER_MINUTES,
	calculateCompletedLateMinutes,
	computeBreakTiming,
	getIstanbulWorkDate,
	isAllowedBreakDuration,
	normalizeUserRole,
	type BreakStatus,
	type CreateQrPointResult,
	type DeleteQrPointResult,
	type EmployeeBreakDto,
	type EmployeeDashboardData,
	type ManagerBreakDto,
	type ManagerDashboardData,
	type ManagerLateItemDto,
	type QrPointDto,
	type ScanQrResult,
	type UserRole
} from '#lib/breaks.ts';

export type {
	CreateQrPointResult,
	DeleteQrPointResult,
	EmployeeBreakDto,
	EmployeeDashboardData,
	ManagerBreakDto,
	ManagerDashboardData,
	ManagerLateItemDto,
	QrPointDto,
	ScanQrResult
};

/** Returns the default dashboard path for a given user role. */
export function getHomePathForRole(role: string | null | undefined): '/manager' | '/employee' {
	return normalizeUserRole(role) === 'manager' ? '/manager' : '/employee';
}

/** Ensures the request has an authenticated session or redirects to /login. */
export function requireAuth(locals: App.Locals): AuthUser {
	if (!locals.user || !locals.session) {
		redirect(303, '/login');
	}

	return locals.user;
}

/** Ensures the user is authenticated and holds the required role, redirecting otherwise. */
export function requireRole(locals: App.Locals, role: UserRole): AuthUser {
	const currentUser = requireAuth(locals);
	const currentRole = normalizeUserRole(currentUser.role);

	if (currentRole !== role) {
		redirect(303, getHomePathForRole(currentRole));
	}

	return currentUser;
}

function toQrPointDto(row: QrPointRow): QrPointDto {
	return {
		id: row.id,
		label: row.label,
		code: row.code,
		isActive: row.isActive,
		createdAt: row.createdAt.toISOString()
	};
}

function computeRowLateMinutes(
	row: {
		startedAt: Date;
		endedAt: Date | null;
		durationMinutes: number;
		bufferMinutes: number;
		status: BreakStatus;
	},
	now: Date
): number {
	if (row.status === 'active' && row.endedAt === null) {
		return computeBreakTiming(row.startedAt, row.durationMinutes, row.bufferMinutes, now)
			.lateMinutes;
	}

	if (row.endedAt) {
		const computed = calculateCompletedLateMinutes(
			row.startedAt,
			row.endedAt,
			row.durationMinutes,
			row.bufferMinutes
		);
		return row.status === 'late' ? Math.max(1, computed) : computed;
	}

	return 0;
}

/** Loads the active break (if any) and today's break history for an employee. */
export async function getEmployeeDashboardData(userId: string): Promise<EmployeeDashboardData> {
	const now = new Date();
	const workDate = getIstanbulWorkDate(now);

	const rows = await db
		.select({
			id: breaks.id,
			userId: breaks.userId,
			qrPointId: breaks.qrPointId,
			qrLabel: qrPoints.label,
			durationMinutes: breaks.durationMinutes,
			bufferMinutes: breaks.bufferMinutes,
			startedAt: breaks.startedAt,
			endedAt: breaks.endedAt,
			status: breaks.status,
			workDate: breaks.workDate
		})
		.from(breaks)
		.leftJoin(qrPoints, eq(breaks.qrPointId, qrPoints.id))
		.where(
			and(eq(breaks.userId, userId), or(eq(breaks.workDate, workDate), eq(breaks.status, 'active')))
		)
		.orderBy(desc(breaks.startedAt));

	const todayBreaks: EmployeeBreakDto[] = rows.map((row) => ({
		id: row.id,
		userId: row.userId,
		qrPointId: row.qrPointId,
		qrLabel: row.qrLabel ?? null,
		durationMinutes: row.durationMinutes,
		bufferMinutes: row.bufferMinutes,
		startedAt: row.startedAt.toISOString(),
		endedAt: row.endedAt ? row.endedAt.toISOString() : null,
		status: row.status,
		workDate: row.workDate,
		lateMinutes: computeRowLateMinutes(row, now)
	}));

	const activeBreak =
		todayBreaks.find((item) => item.status === 'active' && item.endedAt === null) ?? null;

	return {
		workDate,
		serverNowIso: now.toISOString(),
		activeBreak,
		todayBreaks
	};
}

/**
 * Handles a QR code scan for an employee:
 * - If the employee currently has an active break, ends it and computes punctuality.
 * - Otherwise validates `durationMinutes` and starts a new active break.
 */
export async function scanQrForEmployee(params: {
	userId: string;
	code: string;
	durationMinutes?: number;
}): Promise<ScanQrResult> {
	const trimmedCode = params.code.trim();
	if (!trimmedCode) {
		return { ok: false, error: 'Geçersiz veya pasif QR kod.' };
	}

	const [qrPoint] = await db
		.select()
		.from(qrPoints)
		.where(and(eq(qrPoints.code, trimmedCode), eq(qrPoints.isActive, true)))
		.limit(1);

	if (!qrPoint) {
		return { ok: false, error: 'Geçersiz veya pasif QR kod.' };
	}

	const [existingActive] = await db
		.select()
		.from(breaks)
		.where(
			and(eq(breaks.userId, params.userId), eq(breaks.status, 'active'), isNull(breaks.endedAt))
		)
		.orderBy(desc(breaks.startedAt))
		.limit(1);

	const now = new Date();

	if (existingActive) {
		const elapsedMs = Math.max(0, now.getTime() - existingActive.startedAt.getTime());
		const allowedMs = (existingActive.durationMinutes + existingActive.bufferMinutes) * 60_000;
		const isLate = elapsedMs > allowedMs;
		const lateMinutes = isLate
			? calculateCompletedLateMinutes(
					existingActive.startedAt,
					now,
					existingActive.durationMinutes,
					existingActive.bufferMinutes
				)
			: 0;
		const nextStatus: BreakStatus = isLate ? 'late' : 'completed';

		const [updated] = await db
			.update(breaks)
			.set({
				endedAt: now,
				status: nextStatus
			})
			.where(
				and(eq(breaks.id, existingActive.id), eq(breaks.status, 'active'), isNull(breaks.endedAt))
			)
			.returning();

		if (!updated) {
			return { ok: false, error: 'Aktif molanız zaten sonlandırılmış. Lütfen sayfayı yenileyin.' };
		}

		let qrLabel: string | null = qrPoint.label;
		if (updated.qrPointId && updated.qrPointId !== qrPoint.id) {
			const [originQr] = await db
				.select({ label: qrPoints.label })
				.from(qrPoints)
				.where(eq(qrPoints.id, updated.qrPointId))
				.limit(1);
			qrLabel = originQr?.label ?? null;
		} else if (!updated.qrPointId) {
			qrLabel = null;
		}

		const breakRecord: EmployeeBreakDto = {
			id: updated.id,
			userId: updated.userId,
			qrPointId: updated.qrPointId,
			qrLabel,
			durationMinutes: updated.durationMinutes,
			bufferMinutes: updated.bufferMinutes,
			startedAt: updated.startedAt.toISOString(),
			endedAt: updated.endedAt ? updated.endedAt.toISOString() : now.toISOString(),
			status: updated.status,
			workDate: updated.workDate,
			lateMinutes
		};

		const message = isLate
			? `Molanız ${lateMinutes} dakika gecikmeli olarak sonlandırıldı.`
			: 'Molanız zamanında tamamlandı. İyi çalışmalar!';

		return {
			ok: true,
			action: 'ended',
			breakRecord,
			isLate,
			lateMinutes,
			message
		};
	}

	if (params.durationMinutes === undefined || !isAllowedBreakDuration(params.durationMinutes)) {
		return {
			ok: false,
			error: 'Lütfen geçerli bir mola süresi seçin (15, 30 veya 60 dk).'
		};
	}

	const [inserted] = await db
		.insert(breaks)
		.values({
			id: crypto.randomUUID(),
			userId: params.userId,
			qrPointId: qrPoint.id,
			durationMinutes: params.durationMinutes,
			bufferMinutes: TOTAL_BUFFER_MINUTES,
			startedAt: now,
			endedAt: null,
			status: 'active',
			workDate: getIstanbulWorkDate(now)
		})
		.returning();

	const breakRecord: EmployeeBreakDto = {
		id: inserted.id,
		userId: inserted.userId,
		qrPointId: inserted.qrPointId,
		qrLabel: qrPoint.label,
		durationMinutes: inserted.durationMinutes,
		bufferMinutes: inserted.bufferMinutes,
		startedAt: inserted.startedAt.toISOString(),
		endedAt: null,
		status: inserted.status,
		workDate: inserted.workDate,
		lateMinutes: 0
	};

	return {
		ok: true,
		action: 'started',
		breakRecord,
		message: `${params.durationMinutes} dakikalık molanız başladı (+${TOTAL_BUFFER_MINUTES} dk gidiş-dönüş payı). İyi dinlenmeler!`
	};
}

/** Loads real-time overdue alerts, active breaks, and today's break logs for managers. */
export async function getManagerDashboardData(): Promise<ManagerDashboardData> {
	const now = new Date();
	const workDate = getIstanbulWorkDate(now);

	const rows = await db
		.select({
			id: breaks.id,
			userId: breaks.userId,
			userName: user.name,
			userEmail: user.email,
			qrPointId: breaks.qrPointId,
			qrLabel: qrPoints.label,
			durationMinutes: breaks.durationMinutes,
			bufferMinutes: breaks.bufferMinutes,
			startedAt: breaks.startedAt,
			endedAt: breaks.endedAt,
			status: breaks.status,
			workDate: breaks.workDate
		})
		.from(breaks)
		.innerJoin(user, eq(breaks.userId, user.id))
		.leftJoin(qrPoints, eq(breaks.qrPointId, qrPoints.id))
		.where(or(eq(breaks.workDate, workDate), eq(breaks.status, 'active')))
		.orderBy(desc(breaks.startedAt));

	const todayBreaks: ManagerBreakDto[] = rows.map((row) => ({
		id: row.id,
		userId: row.userId,
		userName: row.userName,
		userEmail: row.userEmail,
		qrPointId: row.qrPointId,
		qrLabel: row.qrLabel ?? null,
		durationMinutes: row.durationMinutes,
		bufferMinutes: row.bufferMinutes,
		startedAt: row.startedAt.toISOString(),
		endedAt: row.endedAt ? row.endedAt.toISOString() : null,
		status: row.status,
		workDate: row.workDate,
		lateMinutes: computeRowLateMinutes(row, now)
	}));

	const activeBreaks = todayBreaks.filter(
		(item) => item.status === 'active' && item.endedAt === null
	);

	const activeOverdueItems: ManagerLateItemDto[] = activeBreaks
		.filter((item) => item.lateMinutes > 0)
		.map((item) => ({
			id: item.id,
			userId: item.userId,
			userName: item.userName,
			userEmail: item.userEmail,
			qrLabel: item.qrLabel,
			durationMinutes: item.durationMinutes,
			bufferMinutes: item.bufferMinutes,
			startedAt: item.startedAt,
			endedAt: item.endedAt,
			status: item.status,
			isActive: true,
			lateMinutes: item.lateMinutes
		}));

	const completedLateItems: ManagerLateItemDto[] = todayBreaks
		.filter((item) => item.status === 'late')
		.map((item) => ({
			id: item.id,
			userId: item.userId,
			userName: item.userName,
			userEmail: item.userEmail,
			qrLabel: item.qrLabel,
			durationMinutes: item.durationMinutes,
			bufferMinutes: item.bufferMinutes,
			startedAt: item.startedAt,
			endedAt: item.endedAt,
			status: item.status,
			isActive: false,
			lateMinutes: Math.max(1, item.lateMinutes)
		}));

	const lateItems = [...activeOverdueItems, ...completedLateItems].sort((a, b) => {
		if (a.isActive !== b.isActive) {
			return a.isActive ? -1 : 1;
		}
		if (b.lateMinutes !== a.lateMinutes) {
			return b.lateMinutes - a.lateMinutes;
		}
		return b.startedAt.localeCompare(a.startedAt);
	});

	return {
		workDate,
		serverNowIso: now.toISOString(),
		lateItems,
		activeBreaks,
		todayBreaks
	};
}

/** Lists all configured QR points, newest first. */
export async function listQrPoints(): Promise<QrPointDto[]> {
	const rows = await db.select().from(qrPoints).orderBy(desc(qrPoints.createdAt));
	return rows.map(toQrPointDto);
}

function generateQrCode(): string {
	return `MT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/** Creates a new active static QR point with a unique generated code. */
export async function createQrPoint(label: string): Promise<CreateQrPointResult> {
	const trimmedLabel = label.trim();
	if (trimmedLabel.length < 2) {
		return { ok: false, error: 'Lütfen en az 2 karakterlik bir QR noktası adı girin.' };
	}

	if (trimmedLabel.length > 100) {
		return { ok: false, error: 'QR noktası adı en fazla 100 karakter olabilir.' };
	}

	let code = generateQrCode();
	for (let attempt = 0; attempt < 5; attempt++) {
		const [existing] = await db
			.select({ id: qrPoints.id })
			.from(qrPoints)
			.where(eq(qrPoints.code, code))
			.limit(1);
		if (!existing) {
			break;
		}
		code = generateQrCode();
	}

	const [inserted] = await db
		.insert(qrPoints)
		.values({
			id: crypto.randomUUID(),
			label: trimmedLabel,
			code,
			isActive: true
		})
		.returning();

	return {
		ok: true,
		qrPoint: toQrPointDto(inserted),
		message: 'Yeni QR noktası başarıyla oluşturuldu.'
	};
}

/** Deletes a QR point by ID while preserving historical break logs via ON DELETE SET NULL. */
export async function deleteQrPoint(id: string): Promise<DeleteQrPointResult> {
	const trimmedId = id.trim();
	if (!trimmedId) {
		return { ok: false, error: 'Geçersiz QR noktası.' };
	}

	const [deleted] = await db.delete(qrPoints).where(eq(qrPoints.id, trimmedId)).returning();

	if (!deleted) {
		return { ok: false, error: 'QR noktası bulunamadı.' };
	}

	return {
		ok: true,
		deletedId: deleted.id,
		message: 'QR noktası silindi.'
	};
}
