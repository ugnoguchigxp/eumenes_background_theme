import {
	blob,
	index,
	integer,
	sqliteTable,
	text,
	uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { Maker } from "../../shared/schemas/works";

/** Each work, and which of its versions it is now. Times are in ISO 8601, in UTC. */
export const works = sqliteTable("works", {
	id: text("id").primaryKey(),
	/** The episode this was made from, if any. */
	episode: text("episode").unique(),
	/** An episode is kept out of the list until it is saved there. */
	draft: integer("draft", { mode: "boolean" }).notNull().default(false),
	/** The version that it is now. */
	head: integer("head").notNull(),
	/** One more each time that `head` becomes another. */
	revision: integer("revision").notNull(),
	createdAt: text("created_at").notNull(),
	updatedAt: text("updated_at").notNull(),
	/** A WebP made from this work's saved version. */
	thumbnail: blob("thumbnail", { mode: "buffer" }),
	thumbnailVersion: integer("thumbnail_version"),
});

/** All that a work has ever been. A version is never changed, and goes only with its work. */
export const versions = sqliteTable(
	"versions",
	{
		// (A number is never used again, so an old one cannot come to mean another version.)
		id: integer("id").primaryKey({ autoIncrement: true }),
		workId: text("work_id")
			.notNull()
			.references(() => works.id, { onDelete: "cascade" }),
		/** The version it was made from; the first has none. */
		parentId: integer("parent_id"),
		/** The whole work, in JSON. */
		work: text("work").notNull(),
		by: text("by").$type<Maker>().notNull(),
		says: text("says").notNull(),
		/** What whoever made it called it, to find out whether it was made should the answer be lost. */
		key: text("key"),
		madeAt: text("made_at").notNull(),
	},
	(table) => [
		index("versions_work_id").on(table.workId),
		index("versions_parent_id").on(table.parentId),
		uniqueIndex("versions_key").on(table.workId, table.key),
	],
);
