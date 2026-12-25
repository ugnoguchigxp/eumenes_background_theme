/**
 * One work while it is being edited. What is done to it here is seen at once, and sent to the server in the order in
 * which it was done, one thing after the other. The server's word counts: when somebody else was faster, what has not
 * been sent yet is done once more to the work as it is now.
 */
import {
	check,
	edited,
	partsOf,
	registered,
	type Edit,
	type Fault,
	type Judgement,
	type Order,
	type Work,
} from "@shared/play";
import type { OpenWork, Watched } from "@shared/schemas/works";
import { ApiStatusError } from "../../api";
import { saysOf } from "./says";

type Edited = OpenWork & { made: string[] };
type Asked = Edited & {
	says: string;
	without: string[];
	order?: Order | undefined;
};
/** What a request is about: the parts that "this" means, or how far the work is being watched. */
type About = { selected?: string[] | undefined; watched?: Watched | undefined };
type GoTo = "before" | "after" | number;
/** The server's ways to one work. Each fails with an `ApiStatusError` if the server has something against it. */
export type Server = {
	open(): Promise<OpenWork>;
	revision(): Promise<number>;
	edit(asked: {
		revision: number;
		edits: Edit[];
		says: string;
		key: string;
	}): Promise<Edited>;
	goTo(asked: { revision: number; to: GoTo }): Promise<OpenWork>;
	ask(
		asked: { revision: number; request: string } & About,
		signal: AbortSignal,
	): Promise<Asked>;
};

export type Editing = {
	/** As the server has it. */
	saved: OpenWork;
	/** The same with all that has been done to it here, and what is wrong with it. */
	judged: Judgement;
	/** While it goes to another version, or is being written on, nothing else is done to it. */
	doing: "nothing" | "saving" | "going" | "asking";
	/** The server could not be reached the last time; it is tried again. */
	cut: boolean;
	told?: { text: string; wrong: boolean; without?: string[] };
	/** What people are at, by its id. */
	selected?: string;
	/** What was changed last by somebody or something else than whoever sits here. */
	changed: readonly string[];
	/** What was put in here and had to get another id, for somebody else was given it first: from the old to the new. */
	names?: Names;
};
export type Session = ReturnType<typeof createSession>;

/** Milliseconds without a letter after which words that are being written are saved. */
const PAUSE = 1000;
const judgedOf = (work: Work) => check(work, registered) as Judgement;
const editedHere = (work: Work, edits: unknown) =>
	edited(work, edits, registered);

export function createSession(opened: OpenWork, server: Server) {
	/** `key` tells the server that something is sent once more. */
	type Sent = { edits: Edit[]; made: string[]; says: string; key: string };
	/** Done here, and not known to the server yet. */
	let queue: Sent[] = [];
	/** Words that are being written, and the work without them. */
	let typing:
		| { id: string | undefined; set: Record<string, unknown>; before: Work }
		| undefined;
	let pause: ReturnType<typeof setTimeout> | undefined;
	let sending: Promise<void> | undefined;
	let asking: AbortController | undefined;
	/** Somebody has asked for another version, or for the work to be written on: one such thing at a time. */
	let claimed = false;
	let state: Editing = {
		saved: opened,
		judged: judgedOf(opened.work),
		doing: "nothing",
		cut: false,
		changed: [],
	};
	const listeners = new Set<() => void>();
	function set(now: Partial<Editing>) {
		state = { ...state, ...now };
		for (const listener of listeners) listener();
	}
	const tell = (text: string, wrong = true) => set({ told: { text, wrong } });
	const work = () => state.judged.work;
	const locked = () => state.doing === "going" || state.doing === "asking";

	/** Does to `saved` what has not been sent, as far as it still can be done. True if some of it could not. */
	function begin(saved: OpenWork) {
		let now = saved.work;
		const names = new Map<string, string>();
		/** What was put in here, and could not be this time. */
		const lost: string[] = [];
		const kept = queue.flatMap((one) => {
			const all = JSON.stringify(one.edits);
			const edits = renamed(one.edits, names) as Edit[];
			const done = lost.some((id) => all.includes(`"${id}"`))
				? undefined
				: editedHere(now, edits);
			one.made.forEach((id, i) => {
				const other = done?.made?.[i];
				if (other === undefined) lost.push(id);
				else if (other !== id) names.set(id, other);
			});
			if (!done?.work) return [];
			now = done.work;
			return [{ ...one, edits, made: done.made }];
		});
		let dropped = kept.length < queue.length;
		queue = kept;
		// Words that are being written go on where they are.
		if (typing) {
			const { id, set: said } = typing;
			const same = id === undefined ? id : (names.get(id) ?? id);
			const done =
				id !== undefined && lost.includes(id)
					? undefined
					: editedHere(now, changing(same, said));
			if (done?.work) {
				typing = { id: same, set: said, before: now };
				now = done.work;
			} else {
				clearTimeout(pause);
				typing = undefined;
				dropped = true;
			}
		}
		const at = state.selected;
		set({
			saved,
			judged: judgedOf(now),
			cut: false,
			...(at !== undefined && {
				selected: lost.includes(at) ? undefined : (names.get(at) ?? at),
			}),
			...(names.size > 0 && { names }),
		});
		return dropped;
	}
	function rebase(saved: OpenWork) {
		if (begin(saved))
			tell("先に別の所で直されていたため、直しの一部を入れられませんでした。");
	}
	function failed(error: unknown) {
		if (!(error instanceof ApiStatusError)) return set({ cut: true });
		const { message, faults, now } = error.problem;
		if (now) begin(now);
		tell([message, ...(faults ?? []).map(({ why }) => why)].join(" "));
	}

	function send(): Promise<void> {
		sending ??= sendAll().finally(() => (sending = undefined));
		return sending;
	}
	async function sendAll() {
		if (!queue.length) return;
		set({ doing: "saving" });
		while (queue.length) {
			const { edits, says, key } = queue[0]!;
			const { revision, work: before } = state.saved;
			try {
				const { made: _, ...saved } = await server.edit({
					revision,
					edits,
					says,
					key,
				});
				queue.shift();
				// (The server's word counts, whatever was thought here: others may have been at it since it was first sent.)
				const thought = JSON.stringify(editedHere(before, edits).work);
				if (JSON.stringify(saved.work) === thought) set({ saved, cut: false });
				else rebase(saved);
			} catch (error) {
				const problem = error instanceof ApiStatusError ? error : undefined;
				if (!problem || problem.status >= 500) {
					// It is sent again after a while (`look`).
					if (problem) tell(problem.problem.message);
					set({ cut: true });
					break;
				}
				const { now, message } = problem.problem;
				if (!now) {
					// It will not take this one, whenever it is sent.
					queue.shift();
					begin(state.saved);
					tell(message);
				} else rebase(now);
			}
		}
		set({ doing: "nothing" });
	}

	const push = (edits: Edit[], made: string[], before: Work) =>
		queue.push({
			edits,
			made,
			says: saysOf(edits, before),
			key: crypto.randomUUID(),
		});
	function settle() {
		clearTimeout(pause);
		if (!typing) return;
		const { id, set: said, before } = typing;
		typing = undefined;
		const edits = changing(id, said);
		// (Whoever looks whether all is saved is told that nothing is left.)
		if (JSON.stringify(work()) === JSON.stringify(before)) return set({});
		push(edits, [], before);
		void send();
	}
	/** Sends all that is left. True if the server has all of it. */
	async function sent() {
		// (Meanwhile more may have been written.)
		do {
			settle();
			await send();
		} while (typing && !queue.length);
		return !queue.length;
	}
	/** Does something with the work as the server has it, while nothing else is done to it. */
	async function alone<T>(act: () => Promise<T>) {
		if (claimed) return undefined;
		claimed = true;
		try {
			return (await sent()) ? await act() : undefined;
		} finally {
			claimed = false;
			set({ doing: "nothing" });
		}
	}
	/** Something changed the work that was not done here. */
	function taken(saved: OpenWork, told?: Editing["told"]) {
		const before = partsIn(work());
		const changed = [...partsIn(saved.work)].flatMap(([id, it]) =>
			before.get(id) === it ? [] : [id],
		);
		begin(saved);
		set({ changed, ...(told && { told }) });
	}

	return {
		now: () => state,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
		/** Does all of `edits`, and says what was put in, or does none, and tells why. */
		edit(edits: Edit[]): string[] | undefined {
			settle();
			if (locked()) return;
			const done = editedHere(work(), edits);
			if (!done.work) {
				tell(done.faults.map(({ why }: Fault) => why).join(" "));
				return;
			}
			push(edits, done.made, work());
			set({ judged: judgedOf(done.work), told: undefined, changed: [] });
			void send();
			return done.made;
		},
		/** Words of a part (of the work itself without an id) as they are being written: saved after a pause. */
		type(id: string | undefined, words: Record<string, string>) {
			if (locked()) return;
			if (typing && typing.id !== id) settle();
			const before = typing?.before ?? work();
			const said = { ...typing?.set, ...words };
			const done = editedHere(before, changing(id, said));
			if (!done.work) return;
			typing = { id, set: said, before };
			set({ judged: judgedOf(done.work), changed: [] });
			clearTimeout(pause);
			pause = setTimeout(settle, PAUSE);
		},
		settle,
		select(selected: string | undefined) {
			if (selected !== state.selected) set({ selected });
		},
		quiet: () => set({ told: undefined }),
		goTo: (to: GoTo) =>
			alone(async () => {
				set({ doing: "going", told: undefined });
				try {
					const { revision } = state.saved;
					taken(await server.goTo({ revision, to }));
				} catch (error) {
					failed(error);
				}
			}),
		/** Has the work written on. Nothing comes back if that was not done, and else what the show is to do, if anything. */
		async ask(
			request: string,
			about: About = {},
		): Promise<{ order?: Order | undefined } | undefined> {
			return alone(async () => {
				const { signal } = (asking = new AbortController());
				set({ doing: "asking", told: undefined });
				try {
					const { revision } = state.saved;
					const {
						made: _,
						says,
						without,
						order,
						...saved
					} = await server.ask({ revision, request, ...about }, signal);
					taken(saved, { text: says, wrong: false, without });
					return { order };
				} catch (error) {
					if (signal.aborted) tell("やめました。", false);
					else {
						failed(error);
						if (state.cut) tell("返事を受け取れませんでした。");
					}
					return undefined;
				} finally {
					asking = undefined;
				}
			});
		},
		giveUp: () => asking?.abort(),
		save: (put: () => Promise<OpenWork>) =>
			alone(async () => {
				set({ doing: "going" });
				try {
					taken(await put(), {
						text: "作品一覧に保存しました。",
						wrong: false,
					});
				} catch (error) {
					failed(error);
				}
			}),
		/** To be called every few seconds: sends what could not be sent, and looks whether somebody else was at work. */
		async look() {
			if (queue.length) return send();
			if (typing || state.doing !== "nothing") return;
			try {
				const { revision } = state.saved;
				const now = await server.revision();
				if (state.cut) set({ cut: false });
				if (now === revision) return;
				const saved = await server.open();
				// (Only if nothing was done here meanwhile: that will meet what the others did by itself.)
				if (state.saved.revision !== revision || queue.length || typing) return;
				taken(saved, {
					text: "別の所で直された分を入れました。",
					wrong: false,
				});
			} catch (error) {
				failed(error);
			}
		},
		/** Whether something is left that the server does not have. */
		unsaved: () => queue.length > 0 || typing !== undefined,
		sent,
		close() {
			settle();
			asking?.abort();
		},
	};
}

type Names = ReadonlyMap<string, string>;
/** What people write, and what is registered under names of its own: it is never an id. */
const WORDS = ["text", "title", "name", "read", "sound"];
/** The same with other ids in it. */
function renamed(it: unknown, names: Names, of = ""): unknown {
	if (typeof it === "string")
		return WORDS.includes(of) ? it : (names.get(it) ?? it);
	if (Array.isArray(it)) return it.map((one) => renamed(one, names, of));
	if (typeof it !== "object" || it === null) return it;
	return Object.fromEntries(
		Object.entries(it).map(([key, value]) => [
			names.get(key) ?? key,
			renamed(value, names, key),
		]),
	);
}

const changing = (
	id: string | undefined,
	set: Record<string, unknown>,
): Edit[] => [{ op: "change", ...(id !== undefined && { id }), set }];

/** What each part of a work says itself, without the parts in it. */
const partsIn = (work: Work) =>
	new Map(
		[...partsOf(work)].map(({ kind, it }) => [
			it.id,
			JSON.stringify(
				kind === "scene"
					? { ...it, beats: it.beats.length }
					: kind === "beat"
						? it.events.length
						: it,
			),
		]),
	);
