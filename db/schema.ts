import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const records = sqliteTable('quantum_records', {
  id: text('id').primaryKey(), owner: text('owner').notNull(), project: text('project').notNull(),
  kind: text('kind').notNull(), payload: text('payload').notNull(), updated: integer('updated').notNull(),
}, t => [index('owner_project_idx').on(t.owner,t.project), index('owner_kind_idx').on(t.owner,t.kind)]);

export const quantumBridgeNonces=sqliteTable('quantum_bridge_nonces',{nonce:text('nonce').primaryKey(),expires:integer('expires').notNull()});
export const quantumAccountBinding=sqliteTable('quantum_account_binding',{accountId:text('account_id').primaryKey(),ownerSubject:text('owner_subject').notNull().unique()});
