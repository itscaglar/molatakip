import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createQrPoint, deleteQrPoint, listQrPoints, requireRole } from '#lib/server/breaks.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requireRole(locals, 'manager');
	const qrPoints = await listQrPoints();

	return {
		user: {
			id: user.id,
			name: user.name,
			email: user.email
		},
		qrPoints
	};
};

export const actions: Actions = {
	create: async ({ locals, request }) => {
		requireRole(locals, 'manager');

		const formData = await request.formData();
		const labelEntry = formData.get('label');
		const label = typeof labelEntry === 'string' ? labelEntry.trim() : '';

		if (!label) {
			return fail(400, {
				action: 'create' as const,
				error: 'Lütfen bir QR noktası adı girin.',
				label
			});
		}

		const result = await createQrPoint(label);
		if (!result.ok) {
			return fail(400, {
				action: 'create' as const,
				error: result.error,
				label
			});
		}

		return {
			action: 'create' as const,
			success: true,
			message: 'QR kod oluşturuldu.'
		};
	},

	delete: async ({ locals, request }) => {
		requireRole(locals, 'manager');

		const formData = await request.formData();
		const idEntry = formData.get('id');
		const id = typeof idEntry === 'string' ? idEntry.trim() : '';

		if (!id) {
			return fail(400, {
				action: 'delete' as const,
				error: 'Geçersiz QR noktası.'
			});
		}

		const result = await deleteQrPoint(id);
		if (!result.ok) {
			return fail(400, {
				action: 'delete' as const,
				error: result.error
			});
		}

		return {
			action: 'delete' as const,
			success: true,
			message: 'QR kod silindi.'
		};
	}
};
