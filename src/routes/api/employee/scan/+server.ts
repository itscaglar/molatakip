import type { RequestHandler } from './$types';
import { normalizeUserRole } from '#lib/breaks.ts';
import { getEmployeeDashboardData, scanQrForEmployee } from '#lib/server/breaks.ts';

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user || !locals.session) {
		return Response.json({ ok: false, error: 'Oturum açmanız gerekiyor.' }, { status: 401 });
	}

	if (normalizeUserRole(locals.user.role) !== 'employee') {
		return Response.json({ ok: false, error: 'Bu işlem yalnızca çalışanlar içindir.' }, { status: 403 });
	}

	let rawBody: unknown;
	try {
		rawBody = await request.json();
	} catch {
		return Response.json({ ok: false, error: 'Geçersiz istek verisi.' }, { status: 400 });
	}

	if (typeof rawBody !== 'object' || rawBody === null) {
		return Response.json({ ok: false, error: 'Geçersiz istek verisi.' }, { status: 400 });
	}

	const payload = rawBody as Record<string, unknown>;
	const code = typeof payload.code === 'string' ? payload.code : '';
	const durationMinutes =
		typeof payload.durationMinutes === 'number' && Number.isFinite(payload.durationMinutes)
			? payload.durationMinutes
			: undefined;

	const scanResult = await scanQrForEmployee({
		userId: locals.user.id,
		code,
		durationMinutes
	});

	const dashboard = await getEmployeeDashboardData(locals.user.id);

	return Response.json(
		{
			...scanResult,
			dashboard
		},
		{ status: scanResult.ok ? 200 : 400 }
	);
};
