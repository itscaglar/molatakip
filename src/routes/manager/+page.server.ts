import type { PageServerLoad } from './$types';
import { getManagerDashboardData, requireRole } from '#lib/server/breaks.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireRole(locals, 'manager');
	const dashboard = await getManagerDashboardData();

	return {
		user: {
			id: user.id,
			name: user.name,
			email: user.email
		},
		dashboard
	};
};
