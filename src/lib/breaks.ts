export const STORE_NAME = 'Kızılay Şubesi';
export const STORE_TIMEZONE = 'Europe/Istanbul';

export const ALLOWED_BREAK_DURATIONS = [15, 30, 60] as const;
export type BreakDuration = (typeof ALLOWED_BREAK_DURATIONS)[number];

/** Travel grace period per direction (outbound + return). */
export const TRAVEL_BUFFER_MINUTES = 1;

/** Total travel grace buffer added to every break duration. */
export const TOTAL_BUFFER_MINUTES = TRAVEL_BUFFER_MINUTES * 2;

export type UserRole = 'manager' | 'employee';
export type BreakStatus = 'active' | 'completed' | 'late';
export type BreakPhase = 'normal' | 'buffer' | 'overdue';
export type BreakStage = 'outbound' | 'break' | 'return' | 'overdue';

export interface BreakTiming {
	elapsedSeconds: number;
	baseDurationSeconds: number;
	allowedTotalSeconds: number;
	remainingBaseSeconds: number;
	remainingGraceSeconds: number;
	outboundSeconds: number;
	returnSeconds: number;
	remainingOutboundSeconds: number;
	remainingBreakSeconds: number;
	remainingReturnSeconds: number;
	stage: BreakStage;
	phase: BreakPhase;
	lateMinutes: number;
	progressPercent: number;
}

export interface QrPointDto {
	id: string;
	label: string;
	code: string;
	isActive: boolean;
	createdAt: string;
}

export interface EmployeeBreakDto {
	id: string;
	userId: string;
	qrPointId: string | null;
	qrLabel: string | null;
	durationMinutes: number;
	bufferMinutes: number;
	startedAt: string;
	endedAt: string | null;
	status: BreakStatus;
	workDate: string;
	lateMinutes: number;
}

export interface EmployeeDashboardData {
	workDate: string;
	serverNowIso: string;
	activeBreak: EmployeeBreakDto | null;
	todayBreaks: EmployeeBreakDto[];
}

export interface ManagerBreakDto {
	id: string;
	userId: string;
	userName: string;
	userEmail: string;
	qrPointId: string | null;
	qrLabel: string | null;
	durationMinutes: number;
	bufferMinutes: number;
	startedAt: string;
	endedAt: string | null;
	status: BreakStatus;
	workDate: string;
	lateMinutes: number;
}

export interface ManagerLateItemDto {
	id: string;
	userId: string;
	userName: string;
	userEmail: string;
	qrLabel: string | null;
	durationMinutes: number;
	bufferMinutes: number;
	startedAt: string;
	endedAt: string | null;
	status: BreakStatus;
	isActive: boolean;
	lateMinutes: number;
}

export interface ManagerDashboardData {
	workDate: string;
	serverNowIso: string;
	lateItems: ManagerLateItemDto[];
	activeBreaks: ManagerBreakDto[];
	todayBreaks: ManagerBreakDto[];
}

export type ScanQrResult =
	| {
			ok: true;
			action: 'started';
			breakRecord: EmployeeBreakDto;
			message: string;
	  }
	| {
			ok: true;
			action: 'ended';
			breakRecord: EmployeeBreakDto;
			isLate: boolean;
			lateMinutes: number;
			message: string;
	  }
	| {
			ok: false;
			error: string;
	  };

export type CreateQrPointResult =
	| {
			ok: true;
			qrPoint: QrPointDto;
			message: string;
	  }
	| {
			ok: false;
			error: string;
	  };

export type DeleteQrPointResult =
	| {
			ok: true;
			deletedId: string;
			message: string;
	  }
	| {
			ok: false;
			error: string;
	  };

const workDateFormatter = new Intl.DateTimeFormat('en-CA', {
	timeZone: STORE_TIMEZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

const timeFormatter = new Intl.DateTimeFormat('tr-TR', {
	timeZone: STORE_TIMEZONE,
	hour: '2-digit',
	minute: '2-digit',
	hour12: false
});

function toDate(value: Date | string): Date {
	return value instanceof Date ? value : new Date(value);
}

/** Normalizes any stored role string into a strict UserRole value. */
export function normalizeUserRole(role: string | null | undefined): UserRole {
	return role === 'manager' ? 'manager' : 'employee';
}

/** Type guard verifying that a numeric duration is one of the allowed break presets. */
export function isAllowedBreakDuration(value: number): value is BreakDuration {
	return (ALLOWED_BREAK_DURATIONS as readonly number[]).includes(value);
}

/** Returns the YYYY-MM-DD work date in Europe/Istanbul timezone. */
export function getIstanbulWorkDate(date: Date = new Date()): string {
	return workDateFormatter.format(date);
}

/** Formats a Date or ISO timestamp as HH:mm in Europe/Istanbul timezone. */
export function formatIstanbulTime(date: Date | string): string {
	return timeFormatter.format(toDate(date));
}

/** Formats a non-negative duration in seconds as MM:SS. */
export function formatCountdown(totalSeconds: number): string {
	const safeSeconds = Math.max(0, Math.floor(totalSeconds));
	const minutes = Math.floor(safeSeconds / 60);
	const seconds = safeSeconds % 60;
	return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Computes real-time break timing metrics, phase, and overdue minutes relative to `now`.
 */
export function computeBreakTiming(
	startedAt: Date | string,
	durationMinutes: number,
	bufferMinutes: number,
	now: Date = new Date()
): BreakTiming {
	const startMs = toDate(startedAt).getTime();
	const elapsedMs = Math.max(0, now.getTime() - startMs);
	const elapsedSeconds = Math.floor(elapsedMs / 1000);

	const baseDurationSeconds = Math.max(0, durationMinutes * 60);
	const bufferSeconds = Math.max(0, bufferMinutes * 60);
	const allowedTotalSeconds = baseDurationSeconds + bufferSeconds;

	const outboundSeconds = Math.floor(bufferSeconds / 2);
	const returnSeconds = bufferSeconds - outboundSeconds;
	const breakEndSeconds = outboundSeconds + baseDurationSeconds;

	const remainingBaseSeconds = Math.max(0, baseDurationSeconds - elapsedSeconds);
	const remainingGraceSeconds = Math.max(0, allowedTotalSeconds - elapsedSeconds);

	const remainingOutboundSeconds = Math.max(0, outboundSeconds - elapsedSeconds);
	const remainingBreakSeconds =
		elapsedSeconds < outboundSeconds
			? baseDurationSeconds
			: Math.max(0, breakEndSeconds - elapsedSeconds);
	const remainingReturnSeconds =
		elapsedSeconds < breakEndSeconds
			? returnSeconds
			: Math.max(0, allowedTotalSeconds - elapsedSeconds);

	let stage: BreakStage;
	if (elapsedSeconds < outboundSeconds) {
		stage = 'outbound';
	} else if (elapsedSeconds < breakEndSeconds) {
		stage = 'break';
	} else if (elapsedSeconds <= allowedTotalSeconds) {
		stage = 'return';
	} else {
		stage = 'overdue';
	}

	let phase: BreakPhase;
	if (stage === 'overdue') {
		phase = 'overdue';
	} else if (stage === 'return' && returnSeconds > 0) {
		phase = 'buffer';
	} else {
		phase = 'normal';
	}

	const lateMinutes =
		elapsedSeconds > allowedTotalSeconds
			? Math.max(1, Math.ceil((elapsedSeconds - allowedTotalSeconds) / 60))
			: 0;

	const progressPercent =
		allowedTotalSeconds > 0
			? Math.min(100, Math.round((elapsedSeconds / allowedTotalSeconds) * 100))
			: 100;

	return {
		elapsedSeconds,
		baseDurationSeconds,
		allowedTotalSeconds,
		remainingBaseSeconds,
		remainingGraceSeconds,
		outboundSeconds,
		returnSeconds,
		remainingOutboundSeconds,
		remainingBreakSeconds,
		remainingReturnSeconds,
		stage,
		phase,
		lateMinutes,
		progressPercent
	};
}

/**
 * Calculates how many minutes late a completed break finished beyond duration + buffer.
 */
export function calculateCompletedLateMinutes(
	startedAt: Date | string,
	endedAt: Date | string,
	durationMinutes: number,
	bufferMinutes: number
): number {
	const startMs = toDate(startedAt).getTime();
	const endMs = toDate(endedAt).getTime();
	const elapsedMs = Math.max(0, endMs - startMs);
	const allowedMs = Math.max(0, (durationMinutes + bufferMinutes) * 60_000);

	if (elapsedMs <= allowedMs) {
		return 0;
	}

	return Math.max(1, Math.ceil((elapsedMs - allowedMs) / 60_000));
}
