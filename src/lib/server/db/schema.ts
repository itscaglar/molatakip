import { relations } from 'drizzle-orm';
import { boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import type { BreakStatus } from '../../breaks.ts';
import { user } from './auth.schema.ts';

export const qrPoints = pgTable('qr_points', {
	id: text('id').primaryKey(),
	label: text('label').notNull(),
	code: text('code').notNull().unique(),
	isActive: boolean('is_active').notNull().default(true),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const breaks = pgTable(
	'breaks',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		qrPointId: text('qr_point_id').references(() => qrPoints.id, { onDelete: 'set null' }),
		durationMinutes: integer('duration_minutes').notNull(),
		bufferMinutes: integer('buffer_minutes').notNull(),
		startedAt: timestamp('started_at').notNull(),
		endedAt: timestamp('ended_at'),
		status: text('status').$type<BreakStatus>().notNull().default('active'),
		workDate: text('work_date').notNull()
	},
	(table) => [
		index('breaks_user_id_idx').on(table.userId),
		index('breaks_work_date_idx').on(table.workDate),
		index('breaks_status_idx').on(table.status)
	]
);

export const qrPointsRelations = relations(qrPoints, ({ many }) => ({
	breaks: many(breaks)
}));

export const breaksRelations = relations(breaks, ({ one }) => ({
	user: one(user, {
		fields: [breaks.userId],
		references: [user.id]
	}),
	qrPoint: one(qrPoints, {
		fields: [breaks.qrPointId],
		references: [qrPoints.id]
	})
}));

export type QrPointRow = typeof qrPoints.$inferSelect;
export type BreakRow = typeof breaks.$inferSelect;

export * from './auth.schema.ts';
