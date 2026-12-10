import { homeFor } from '#lib/client/roles.ts';
import { redirect } from '@sveltejs/kit';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/sign-in');
	redirect(303, homeFor(locals.user.role));
};
