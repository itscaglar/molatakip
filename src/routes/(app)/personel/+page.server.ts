import { homeFor } from '#lib/client/roles.ts';
import { redirect } from '@sveltejs/kit';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/sign-in');
	if (locals.user.role !== 'personel') redirect(303, homeFor(locals.user.role));

	return {
		name: locals.user.name,
		role: locals.user.role
	};
};
