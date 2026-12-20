import type { PageServerLoad } from './$types';
import { getEmployeeDashboardData, requireRole } from '#lib/server/breaks.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireRole(locals, 'employee');
	const dashboard = await getEmployeeDashboardData(user.id);

	return {
		user: {
			id: user.id,
			name: user.name,
			email: user.email
		},
		dashboard
	};
};
