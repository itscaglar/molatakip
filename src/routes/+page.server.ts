import { redirect } from '@sveltejs/kit';
import { getHomePathForRole } from '#lib/server/breaks.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user && locals.session) {
		redirect(303, getHomePathForRole(locals.user.role));
	}

	redirect(303, '/login');
};
