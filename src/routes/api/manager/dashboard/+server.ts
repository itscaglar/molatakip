import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { normalizeUserRole } from '#lib/breaks.ts';
import { getManagerDashboardData } from '#lib/server/breaks.ts';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user || !locals.session) {
		return json(
			{ error: 'Oturum açmanız gerekiyor.' },
			{
				status: 401,
				headers: { 'Cache-Control': 'no-store' }
			}
		);
	}

	if (normalizeUserRole(locals.user.role) !== 'manager') {
		return json(
			{ error: 'Bu işlem için yönetici yetkisi gerekiyor.' },
			{
				status: 403,
				headers: { 'Cache-Control': 'no-store' }
			}
		);
	}

	const dashboard = await getManagerDashboardData();

	return json(dashboard, {
		headers: { 'Cache-Control': 'no-store' }
	});
};
