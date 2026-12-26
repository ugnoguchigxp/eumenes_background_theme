/**
 * All that is done with works, whoever asks for it: the pages, programs that come by MCP, and the studio's own writer.
 * What cannot be done is thrown as an HttpError, with a message that people can read.
 */
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import {
	check,
	edited,
	emptyWork,
	happens,
	recorded,
	registered,
	type Edit,
	type Fault,
	type Judgement,
	type Played,
	type Work,
} from "../../../shared/play";
import type { Maker, OpenWork } from "../../../shared/schemas/works";
import { HttpError } from "../../app/http-error";
import type { AppDatabase, AppDatabaseClient } from "../../db";
import { versions, works } from "../../db/schema";

type Reader = Pick<AppDatabase, "select">;
type Writer = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
export type Works = ReturnType<typeof createWorks>;

/** That something sent has not the form it should have. */
export const formFault = (where: string, what: string): Fault => ({
	step: 1,
	kind: "form",
	names: [where, what],
	why: `${where}: ${what}`,
});

// (No letters or numbers that look like others.)
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const newId = () =>
	`w${Array.from(
		crypto.getRandomValues(new Uint8Array(8)),
		(byte) => LETTERS[byte % LETTERS.length],
	).join("")}`;

/** What is stored as a work, with what there is to say of it; nothing if it cannot be read. */
function judged(text: string): Judgement | undefined {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return undefined;
	}
	const all = check(raw, registered);
	return all.work && all;
}

/** An open work with what is wrong with it, and what happens in it. */
export const judgedOf = ({ work }: OpenWork) => {
	const judged = check(work, registered);
	if (!judged.work) throw new Error("A work that was open has no form");
	return judged;
};

function rowOf(db: Reader, id: string) {
	const row = db
		.select({
			id: works.id,
			episode: works.episode,
			draft: works.draft,
			revision: works.revision,
			head: works.head,
			updatedAt: works.updatedAt,
			text: versions.work,
			before: versions.parentId,
			after: sql<
				number | null
			>`(select max(child.id) from ${versions} child where child.parent_id = ${works.head})`,
		})
		.from(works)
		.innerJoin(versions, eq(versions.id, works.head))
		.where(eq(works.id, id))
		.get();
	if (!row) throw new HttpError(404, "この作品はありません。");
	return row;
}
type Row = ReturnType<typeof rowOf>;

const idOfEpisode = (db: Reader, episode: string) =>
	db
		.select({ id: works.id })
		.from(works)
		.where(eq(works.episode, episode))
		.get()?.id;

/** Whether it is a draft that nobody has changed: any change makes a version from another one. */
const untouched = (db: Reader, id: string) =>
	rowOf(db, id).draft &&
	!db
		.select({ id: versions.id })
		.from(versions)
		.where(and(eq(versions.workId, id), isNotNull(versions.parentId)))
		.get();

const publishedAt = (id: string, version: number) =>
	and(eq(works.id, id), eq(works.head, version), eq(works.draft, false));

function opened({
	id,
	episode,
	draft,
	revision,
	head,
	updatedAt,
	...row
}: Row): OpenWork {
	const work = judged(row.text)?.work;
	if (!work)
		throw new HttpError(
			500,
			"この作品は、保存された中身の形が合わないため、読めません。",
		);
	return {
		id,
		...(episode !== null && { episode, draft }),
		revision,
		version: head,
		work,
		before: row.before !== null,
		after: row.after !== null,
		updatedAt,
	};
}

/**
 * An open work, if there is nothing to be put right before it is played.
 * What is wrong is told in the words for programs too: the pages do not ask while they know of any.
 */
export function playable(open: OpenWork): Work {
	const { work, faults } = judgedOf(open);
	if (!happens(work))
		faults.push(formFault("scenes", "nothing happens in the work yet"));
	if (faults.length)
		throw new HttpError(409, "間違いが残っているので、書き出せません。", {
			faults,
		});
	return work;
}

type Made = {
	by: Maker;
	says?: string | undefined;
	/** See `someEdits` (../../../shared/schemas/works.ts). */
	key?: string | undefined;
};
/** Stores a version, and gives its number. */
const put = (
	db: Writer,
	workId: string,
	work: Work,
	{
		by,
		says = "",
		key,
		parentId,
		madeAt,
	}: Made & { parentId?: number } & {
		madeAt: string;
	},
) =>
	db
		.insert(versions)
		.values({
			workId,
			parentId,
			work: JSON.stringify(work),
			by,
			says,
			key,
			madeAt,
		})
		.returning({ id: versions.id })
		.get().id;

export function createWorks({ read, write }: AppDatabaseClient) {
	/** Does all of something or nothing, with no other writing in between. */
	const together = <T>(act: (db: Writer, now: string) => T) =>
		write.execute((db) =>
			db.transaction((tx) => act(tx, new Date().toISOString()), {
				behavior: "immediate",
			}),
		);
	function make(
		db: Writer,
		work: Work,
		by: Maker,
		now: string,
		episode?: string,
	) {
		let id = newId();
		while (
			db.select({ id: works.id }).from(works).where(eq(works.id, id)).get()
		)
			id = newId();
		db.insert(works)
			.values({
				id,
				episode,
				draft: episode !== undefined,
				head: 0,
				revision: 1,
				createdAt: now,
				updatedAt: now,
			})
			.run();
		const head = put(db, id, recorded(work, registered), { by, madeAt: now });
		db.update(works).set({ head }).where(eq(works.id, id)).run();
		return opened(rowOf(db, id));
	}
	/**
	 * Makes of a work the version that `next` gives, if nobody has changed it since `revision`. If there is one of that
	 * `key` it has been done, and is not done again.
	 */
	const change = (
		id: string,
		revision: number,
		next: (db: Writer, row: Row, now: string) => number,
		key?: string,
	) =>
		together((db, now) => {
			const row = rowOf(db, id);
			if (key !== undefined) {
				const its = and(eq(versions.workId, id), eq(versions.key, key));
				const done = db
					.select({ id: versions.id })
					.from(versions)
					.where(its)
					.get();
				if (done) return opened(row);
			}
			if (row.revision !== revision)
				throw new HttpError(409, "この作品は、ほかの所で先に変わっています。", {
					now: opened(row),
				});
			db.update(works)
				.set({
					head: next(db, row, now),
					revision: revision + 1,
					updatedAt: now,
				})
				.where(eq(works.id, id))
				.run();
			return opened(rowOf(db, id));
		});

	return {
		/** The one changed last comes first. One that cannot be read is among them, with a title that says so. */
		list: () =>
			read
				.select({
					id: works.id,
					updatedAt: works.updatedAt,
					text: versions.work,
				})
				.from(works)
				.innerJoin(versions, eq(versions.id, works.head))
				.where(eq(works.draft, false))
				.orderBy(desc(works.updatedAt), works.id)
				.all()
				.map(({ text, ...row }) => {
					const it = judged(text);
					return {
						...row,
						title: it ? it.work.title : "（読めない作品）",
						scenes: it ? it.work.scenes.length : 0,
						faults: it ? it.faults.length : 1,
					};
				}),

		open: (id: string) => opened(rowOf(read, id)),

		/**
		 * The work that is played in place of the episode, if there is one. A draft that nobody has changed is not: it is
		 * what the episode was on the day it was opened, and may no longer go with the parts.
		 */
		idInPlaceOf(episode: string) {
			const id = idOfEpisode(read, episode);
			return id && !untouched(read, id) ? id : undefined;
		},

		revision: (id: string) => rowOf(read, id).revision,

		thumbnail: (id: string, version: number) =>
			read
				.select({ image: works.thumbnail })
				.from(works)
				.where(
					and(publishedAt(id, version), eq(works.thumbnailVersion, version)),
				)
				.get()?.image ?? undefined,

		/** A picture is saved only while the pictured version is still current. */
		keepThumbnail: (id: string, version: number, image: Buffer) =>
			together(
				(db) =>
					db
						.update(works)
						.set({ thumbnail: image, thumbnailVersion: version })
						.where(publishedAt(id, version))
						.returning({ id: works.id })
						.get() !== undefined,
			),

		/** Of `raw`, or of nothing yet. */
		async create(raw: unknown, by: Maker) {
			const { work, faults } = check(
				raw === undefined ? emptyWork() : raw,
				registered,
			);
			if (!work)
				throw new HttpError(422, "作品として読めない形です。", { faults });
			return together((db, now) => make(db, work, by, now));
		},

		/**
		 * One editable work per episode, initially visible from the episode gallery only. As long as nobody has changed it,
		 * it becomes what the episode has become since. (The version it was stays, but is not one to go back to by undoing.)
		 */
		openEpisode: (episode: string, work: Work) =>
			together((db, now) => {
				const id = idOfEpisode(db, episode);
				if (!id) return make(db, work, "person", now, episode);
				const row = rowOf(db, id);
				const newest = recorded(work, registered);
				if (row.text === JSON.stringify(newest) || !untouched(db, id))
					return opened(row);
				const head = put(db, id, newest, {
					by: "person",
					says: "エピソードの今の台本を取り込んだ",
					madeAt: now,
				});
				db.update(works)
					.set({ head, revision: row.revision + 1, updatedAt: now })
					.where(eq(works.id, id))
					.run();
				return opened(rowOf(db, id));
			}),

		/** Puts the existing draft in the works list, preserving its history. */
		save: (id: string) =>
			together((db, now) => {
				const row = rowOf(db, id);
				if (!row.draft) return opened(row);
				db.update(works)
					.set({ draft: false, revision: row.revision + 1, updatedAt: now })
					.where(eq(works.id, id))
					.run();
				return opened(rowOf(db, id));
			}),

		/** Does all of `edits` or none. What the work then lacks to be played does not keep it from being stored. */
		async edit(
			id: string,
			revision: number,
			edits: Edit[],
			{ played, ...as }: Made & { played?: Played | undefined },
		) {
			let made: string[] = [];
			const now = await change(
				id,
				revision,
				(db, row, madeAt) => {
					const done = edited(opened(row).work, edits, registered, played);
					if (!done.work)
						throw new HttpError(422, "この直しはできません。", {
							faults: done.faults,
						});
					made = done.made;
					return put(db, id, done.work, { ...as, parentId: row.head, madeAt });
				},
				as.key,
			);
			return { ...now, made };
		},

		/** To the version it was made from, to the newest made from it, or to any of its own by the number. */
		goTo: (id: string, revision: number, to: "before" | "after" | number) =>
			change(id, revision, (db, row) => {
				const found =
					typeof to === "string"
						? row[to]
						: db
								.select({ id: versions.id })
								.from(versions)
								.where(and(eq(versions.id, to), eq(versions.workId, id)))
								.get()?.id;
				if (found) return found;
				const message = {
					before: "これより前の版はありません。",
					after: "これより後の版はありません。",
				};
				throw new HttpError(
					422,
					typeof to === "string"
						? message[to]
						: "この作品に、その番号の版はありません。",
					{ faults: [formFault("to", `there is no version ${to}`)] },
				);
			}),

		/** The newest first. */
		versions: (id: string) => ({
			head: rowOf(read, id).head,
			versions: read
				.select({
					id: versions.id,
					parent: versions.parentId,
					by: versions.by,
					says: versions.says,
					madeAt: versions.madeAt,
				})
				.from(versions)
				.where(eq(versions.workId, id))
				.orderBy(desc(versions.id))
				.all(),
		}),

		/** With all of its versions. */
		remove: (id: string) =>
			together((db) => {
				rowOf(db, id);
				db.delete(works).where(eq(works.id, id)).run();
			}),
	};
}
