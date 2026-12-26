/**
 * Plays a work on the screen, scene after scene. It holds the clock and the view, and has the stages, the people and
 * the things made that it needs: each once, and kept while the work changes under it. Whoever calls runs the loop and
 * tells the time.
 */
import {
	type Group,
	type Object3D,
	PerspectiveCamera,
	Vector3,
	type WebGLRenderer,
} from "three";
import {
	madeOf,
	tableAt,
	timetables,
	withOwn,
	type Order,
	type Body,
	type Hour,
	type Judgement,
	type Registered,
	type Scene,
	type StagePlan,
	type Timetable,
	type Timing,
	type Work,
} from "../play";
import { known, own } from "../play/registered";
import { createClock, type Clock } from "./clock";
import type {
	MakeSpell,
	MakeStage,
	PersonDrawn,
	PropDrawn,
	Seen,
	SpellDrawn,
	StageDrawn,
	Tread,
} from "./drawn";
import type { Feet } from "./cues";
import { WIDE, type Heights } from "./near";
import { obeyed } from "./orders";
import { inShot } from "./portrait";
import { setting, type Setting } from "./scene";
import { sample, spellKey } from "./spells";
import { chargeable, chargesOf } from "./charged";
import { createView, type View } from "./view";

type Asked = Readonly<Record<string, unknown>>;
/** Who makes what is seen, by the names that are registered. */
export type Makers = {
	stages: Readonly<Record<string, MakeStage>>;
	props: Readonly<Record<string, (values?: Asked) => PropDrawn>>;
	spells?: Readonly<Record<string, MakeSpell>>;
	person(asked: Asked): PersonDrawn;
	/** How somebody moves, without anybody being drawn. */
	body(asked: Asked): Body;
};
/** Where a mark is on the picture: 0 to 1 from its left and from its top. */
export type Marked = { mark: string; x: number; y: number };
export type Shown = {
	second: number;
	table: Timetable;
	scene: Scene;
	/** The shot it is seen in. */
	shot: string;
};
export type ShowPreparation =
	| {
			phase: "stage";
			stage: string;
			done: number;
			total: number;
			shots?: { done: number; total: number };
	  }
	| { phase: "motion"; done: number; total: number };
type ReportPreparation = (progress: ShowPreparation) => void;
export type Show = {
	/**
	 * From now on this work is played: what of it is new gets made. It is over when all of it can be drawn, or another
	 * work has come meanwhile.
	 */
	put(
		judged: Judgement,
		now: number,
		report?: ReportPreparation,
	): Promise<void>;
	/** The scenes that can be shown, one after the other. */
	tables(): readonly Timetable[];
	clock: Clock;
	view: View;
	/** Does what whoever watches says, and tells whether it could: there may be no next scene, or no such shot. */
	obey(order: Order, now: number): boolean;
	/** The picture's size on the page, and how many of its pixels go to one of the page's. */
	resize(width: number, height: number, pixels: number): void;
	/**
	 * Draws the work as it is at that second of it (`clock.at`), and says what it is. Nothing is drawn while there is
	 * nothing to be seen, or it is still being made.
	 */
	draw(
		second: number,
		picture?: { width: number; height: number },
	): Shown | undefined;
	/** The marks that are to be seen in what was drawn last. */
	marks(): Marked[];
	dispose(): void;
};

/** A stage with all who come onto it. They are lit by it, so that nobody can go from one to another. */
type Made = {
	stage: StageDrawn;
	people: Map<string, PersonDrawn>;
	things: Map<string, PropDrawn>;
	/** One of each spell that is cast here, never seen: with it the graphics card is ready for all others. */
	spells: Map<string, SpellDrawn>;
	/** What each of the people ever has on, by what both are kept by. */
	worn: Map<string, Set<string>>;
	/** An hour of each weather that it is ever seen in. */
	hours: Map<Hour["weather"], Hour>;
	/** How often somebody new came onto it, and up to which of them all has been got ready to be drawn. */
	came: number;
	ready: number;
	/** Goes on while something is still being got ready. */
	busy?: Promise<void>;
};

function makeStage(
	work: Work,
	name: string,
	makers: Makers["stages"],
	renderer: WebGLRenderer,
	size?: Parameters<StageDrawn["resize"]>,
): Made {
	const { like, values } = madeOf(work, name);
	const make = known(makers, like, "maker of a stage");
	const stage = make(renderer, {
		seed: work.seed,
		...(name !== like && { name }),
		...(values && { values }),
	});
	if (size) stage.resize(...size);
	return {
		stage,
		people: new Map(),
		things: new Map(),
		spells: new Map(),
		worn: new Map(),
		hours: new Map(),
		came: 1,
		ready: 0,
	};
}

/** How far each thing is in its second state, of those that are in it at all; of what opens something, how far that is. */
const turnedIn = ({ things }: Scene) =>
	new Map(
		[...things].flatMap(([id, { much, goes = much }]) =>
			goes ? [[id, goes]] : [],
		),
	);

/** Has these in a group, and nothing else. */
function only(objects: readonly Object3D[], group: Group) {
	const same =
		group.children.length === objects.length &&
		objects.every(({ parent }) => parent === group);
	if (same) return;
	group.clear();
	for (const object of objects) group.add(object);
}
/** Lets go of whoever and whatever is not kept there any more. */
function release(
	{ people, things, spells }: Made,
	kept: ReadonlySet<string> = new Set(),
) {
	for (const all of [people, things])
		for (const [key, drawn] of all) {
			if (kept.has(key)) continue;
			drawn.object.removeFromParent();
			drawn.dispose();
			all.delete(key);
		}
	for (const [key, drawn] of spells) {
		if (kept.has(key)) continue;
		drawn.dispose();
		spells.delete(key);
	}
}
/** Gets ready all who have come onto a stage, for as long as it is `kept`. */
async function preparing(
	own: Made,
	kept: () => boolean,
	report?: (done: number) => void,
) {
	const { stage, people, things, spells } = own;
	let waited = false;
	while (own.ready < own.came && kept()) {
		const { came } = own;
		const fetched = [...things].flatMap(([key, thing]) =>
			thing.ready
				? thing.ready.catch((why: unknown) => {
						// What failed once may not fail again: it is made anew for whoever asks next.
						if (things.get(key) === thing) things.delete(key);
						thing.dispose();
						throw why;
					})
				: [],
		);
		if (!waited && fetched.length) {
			await Promise.all(fetched);
			// (Others may have come meanwhile, or it may have gone.)
			waited = own.came === came;
			continue;
		}
		waited = false;
		for (const [key, { fits }] of people)
			fits?.([...(own.worn.get(key) ?? [])].map((it) => things.get(it)!));
		stage.actors.clear();
		for (const { object } of [...people.values(), ...things.values()]) {
			// (Even what is still shut in another: it is not to be made when that is opened.)
			object.visible = true;
			stage.actors.add(object);
		}
		stage.air.clear();
		for (const { object, solid } of spells.values()) {
			// (All of it, though nothing is there yet: what is not seen is not made ready.)
			solid.traverse((it) => void (it.visible = true));
			stage.actors.add(solid);
			stage.air.add(object);
		}
		for (const { charged, sparks } of things.values())
			for (const it of [charged, sparks]) {
				if (!it) continue;
				it.round.visible = true;
				stage.air.add(it.round);
			}
		await stage.prepare(report, [...own.hours.values()]);
		own.ready = came;
	}
}
/** Whether the same things are in both. */
const alike = (one = new Set<string>(), other = new Set<string>()) =>
	one.size === other.size && [...one].every((it) => other.has(it));

/** Who has what on at some time in these scenes. */
function wornIn(
	tables: readonly Timetable[],
	keyOf: (id: string, table: Timetable) => string,
) {
	const all = new Map<string, Set<string>>();
	for (const table of tables)
		for (const [id, stays] of table.things)
			for (const stay of stays) {
				if (!("worn" in stay)) continue;
				const who = keyOf(stay.worn, table);
				all.set(who, (all.get(who) ?? new Set()).add(keyOf(id, table)));
			}
	return all;
}

/** The same portrait framing lasts throughout its shot, but where that moves. */
function portraitFrames(view: View) {
	const portraits = new Map<
		Timetable["shots"][number],
		{ aspect: number; seen: Seen | undefined }
	>();
	return {
		clear: () => portraits.clear(),
		frame(
			second: number,
			table: Timetable,
			scene: Scene,
			plan: StagePlan,
			heights: Heights,
			aspect: number,
			props: Work["props"],
		) {
			const cut =
				table.shots.findLast(({ from }) => from <= second) ?? table.shots[0]!;
			const found = portraits.get(cut);
			if (found?.aspect === aspect && !scene.camera) return found.seen;
			const seen = view.portrait(scene, plan, heights, aspect, (shot) =>
				inShot(table, cut, shot, heights, new Set(props.map(({ id }) => id))),
			);
			portraits.set(cut, { aspect, seen });
			return seen;
		},
	};
}

/** Where the marks are within the camera's picture. */
function marksIn(
	marks: StagePlan["marks"],
	{ eye, to, fov }: Seen,
	aspect: number,
	groundAt: Heights["groundAt"],
): Marked[] {
	const camera = new PerspectiveCamera(fov, aspect);
	camera.position.set(...eye);
	camera.lookAt(...to);
	camera.updateMatrixWorld();
	return Object.entries(marks).flatMap(
		([
			mark,
			{
				at: [x, z],
			},
		]) => {
			const at = new Vector3(x, groundAt(x, z), z).project(camera);
			return Math.max(Math.abs(at.x), Math.abs(at.y), Math.abs(at.z)) < 1
				? [{ mark, x: (at.x + 1) / 2, y: (1 - at.y) / 2 }]
				: [];
		},
	);
}

/** Gives the page its turn. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 4));

/** Gets each stage ready before proceeding to the next one. */
async function prepareStages(
	stages: {
		name: string;
		steps: number;
		prepare(report?: (done: number) => void): Promise<void>;
	}[],
	current: () => boolean,
	report?: ReportPreparation,
) {
	const total = stages.reduce((sum, { steps }) => sum + steps, 0);
	let done = 0;
	for (const { name, steps, prepare } of stages) {
		let last = -1;
		const stageReady =
			report &&
			((ready: number) => {
				if (!current() || ready <= last) return;
				last = ready;
				report({
					phase: "stage",
					stage: name,
					done: done + ready,
					total,
					...(ready > 0 && { shots: { done: ready - 1, total: steps - 1 } }),
				});
			});
		stageReady?.(0);
		if (!current()) return;
		await prepare(stageReady);
		if (!current()) return;
		stageReady?.(steps);
		done += steps;
	}
}

/** Lets everyone who plans ahead, as for a whole walk, do so before they are drawn. */
async function prepareMotion(
	tables: readonly Timetable[],
	settingOf: (table: Timetable) => Setting,
	current: () => boolean,
	report?: ReportPreparation,
) {
	const total = report
		? tables.reduce(
				(sum, { people }) =>
					[...people.values()].reduce(
						(count, { moves }) => count + moves.length,
						sum,
					),
				0,
			)
		: 0;
	let done = 0;
	if (total) report?.({ phase: "motion", done, total });
	for (const table of tables)
		for (const { moves } of table.people.values())
			for (const { from } of moves) {
				if (!current()) return;
				settingOf(table).set(from);
				report?.({ phase: "motion", done: ++done, total });
				await pause();
			}
}

/** The prints of those who walk over ground that keeps them; `feetOn` is where their feet come down in a scene, if its ground does. */
function footprints(feetOn: (table: Timetable) => Feet | undefined) {
	const known = new Map<Timetable, readonly Tread[]>();
	/** All the steps that leave prints in a scene, the first first. */
	function of(table: Timetable): readonly Tread[] {
		const old = known.get(table);
		if (old) return old;
		const feet = feetOn(table);
		const own = feet
			? [...table.people]
					.flatMap(([who, { moves }]) =>
						moves.flatMap((move) =>
							move.act === "walk" && move.rides === undefined
								? feet(table, who, move.steps)
								: [],
						),
					)
					.filter(({ wet }) => !wet)
					.toSorted((a, b) => a.second - b.second)
			: [];
		known.set(table, own);
		return own;
	}
	return {
		/** Works them out ahead, scene by scene, for as long as they are wanted. */
		async prepare(tables: readonly Timetable[], current: () => boolean) {
			for (const table of tables) {
				if (!current()) return;
				of(table);
				await pause();
			}
		},
		/** Has the ground show the prints of all who have gone over it by then. */
		show(
			table: Timetable,
			{ treads: ground }: StageDrawn,
			{ second: at, hour }: { second: number; hour: Hour },
		) {
			if (!ground) return;
			const all = of(table);
			const later = all.findIndex(({ second }) => second > at);
			ground.set(all, later < 0 ? all.length : later, hour);
		},
		forget: () => known.clear(),
	};
}

/** Has everybody and everything made that these scenes on one stage need and that is not there yet. */
function furnish(
	own: Made,
	here: readonly Timetable[],
	work: Work,
	makers: Makers,
	{
		keyOf,
		thingOf,
	}: {
		keyOf(id: string, table: Timetable): string;
		thingOf(
			id: string,
			table: Timetable,
		): Pick<Work["props"][number], "prop" | "values">;
	},
) {
	const { people, things, spells, hours } = own;
	for (const table of here) {
		const { time, weather } = table;
		if (!hours.has(weather)) {
			hours.set(weather, { time, weather });
			own.came++;
		}
		for (const cast of table.casts) {
			if (spells.has(spellKey(cast))) continue;
			spells.set(spellKey(cast), sample(cast, makers.spells));
			own.came++;
		}
		for (const id of table.people.keys()) {
			const { person } = work.cast.find((one) => one.id === id)!;
			if (people.has(keyOf(id, table))) continue;
			people.set(keyOf(id, table), makers.person(person));
			own.came++;
		}
		for (const id of table.things.keys()) {
			const { prop, values } = thingOf(id, table);
			if (things.has(keyOf(id, table))) continue;
			const make = known(makers.props, prop, "maker of a prop");
			things.set(keyOf(id, table), make(values));
			own.came++;
		}
		for (const id of chargesOf(table).keys()) {
			const thing = things.get(keyOf(id, table))!;
			if (thing.charged) continue;
			things.set(keyOf(id, table), chargeable(thing));
			own.came++;
		}
	}
	const worn = wornIn(here, keyOf);
	// (What is new to somebody has to be fitted to them, and what they have on no more is to go.)
	for (const who of people.keys())
		if (!alike(worn.get(who), own.worn.get(who))) own.came++;
	own.worn = worn;
}

/** How large the stages are drawn: all as the screen has them, or one as a picture of its own has to be. */
function sizing(stages: () => readonly StageDrawn[]) {
	type Size = Parameters<StageDrawn["resize"]>;
	let size: Size | undefined;
	let captured:
		{ stage: StageDrawn; width: number; height: number } | undefined;
	return {
		/** As the screen has them, if that has been said. */
		shown: () => size,
		show(now: Size) {
			size = now;
			captured = undefined;
			for (const stage of stages()) stage.resize(...now);
		},
		/** Has a stage as large as that picture, or as the screen has it again, and says how wide it is for its height. */
		fit(stage: StageDrawn, picture?: { width: number; height: number }) {
			if (picture) {
				const { width, height } = picture;
				if (
					captured?.stage !== stage ||
					captured.width !== width ||
					captured.height !== height
				) {
					stage.resize(width, height, 1);
					captured = { stage, width, height };
				}
				return width / height;
			}
			if (captured && size) {
				for (const each of stages()) each.resize(...size);
				captured = undefined;
			}
			return size ? size[0] / size[1] : WIDE;
		},
	};
}

export function createShow({
	renderer,
	registered,
	makers,
	saying,
	prelude,
	feet,
	lost,
}: {
	renderer: WebGLRenderer;
	registered: Registered;
	makers: Makers;
	/** Seconds that a text takes, if there is a voice that tells. */
	saying?: Timing["saying"];
	/** The second before which no voice is heard. */
	prelude?: number;
	/** Where the feet of the people of a work come down: without it none leaves a print. */
	feet?: (work: Pick<Work, "cast">) => Feet;
	/** Told when the graphics card has gone: nothing is drawn from then on, and another show has to be made. */
	lost?: () => void;
}): Show {
	let tables: Timetable[] = [];
	let work: Work | undefined;
	const clock = createClock(tables);
	const view = createView();
	const made = new Map<string, Made>();
	let settings = new Map<Timetable, Setting>();
	const prints = footprints((table) => {
		const { stage } = made.get(stageOf(table))!;
		return stage.treads?.keeps(table) ? feet?.(work!) : undefined;
	});
	const sizes = sizing(() => [...made.values()].map(({ stage }) => stage));
	const portraits = portraitFrames(view);
	let last: Shown | undefined;
	/** Counts the works that have been put: one that is no longer the last need not be finished. */
	let turn = 0;
	let gone = false;
	/** All that is registered, and the stages of the work's own. */
	let all = registered;
	const planOf = ({ stage }: Timetable) => known(all.stages, stage, "stage");
	const loses = () => {
		gone = true;
		lost?.();
	};
	renderer.domElement.addEventListener("webglcontextlost", loses);

	/** What a thing is, by its name: one that is built into the stage, or one of the work's. */
	const thingOf = (id: string, table: Timetable) =>
		own(planOf(table).fixtures ?? {}, id) ??
		work!.props.find((one) => one.id === id)!;
	/** What somebody or something is kept by, on their stage: whoever is asked for otherwise is another. */
	const keyOf = (id: string, table: Timetable) => {
		const person = work!.cast.find((one) => one.id === id)?.person;
		if (person) return `${id} ${JSON.stringify(person)}`;
		const { prop, values } = thingOf(id, table);
		return `${id} ${JSON.stringify([prop, values])}`;
	};
	const stageOf = ({ stage }: Timetable) =>
		`${stage} ${work!.seed} ${JSON.stringify(madeOf(work!, stage))}`;

	/** Has everything made that the tables need, and nothing else kept. */
	function gather() {
		const wanted = Map.groupBy(tables, stageOf);
		for (const [key, own] of made) {
			const here = wanted.get(key) ?? [];
			const keys = new Set(
				here.flatMap((it) =>
					[...it.people.keys(), ...it.things.keys()].map((id) => keyOf(id, it)),
				),
			);
			for (const { casts } of here)
				for (const cast of casts) keys.add(spellKey(cast));
			release(own, keys);
			if (here.length) continue;
			own.stage.dispose();
			made.delete(key);
		}
		for (const [key, here] of wanted) {
			let own = made.get(key);
			if (!own) {
				own = makeStage(
					work!,
					here[0]!.stage,
					makers.stages,
					renderer,
					sizes.shown(),
				);
				made.set(key, own);
			}
			furnish(own, here, work!, makers, { keyOf, thingOf });
		}
	}
	/** Gets ready whoever is on a stage, one lot after another: a stage is never at it twice at once. */
	function prepared(own: Made, report?: (done: number) => void): Promise<void> {
		if (own.ready === own.came) return Promise.resolve();
		own.busy ??= preparing(
			own,
			() => [...made.values()].includes(own),
			report,
		).finally(() => (own.busy = undefined));
		return own.busy;
	}
	/** What the view has to know of a scene to go near to somebody. */
	function heightsOn(table: Timetable): Heights {
		const { stage, people } = made.get(stageOf(table))!;
		return {
			groundAt: (x, z) => stage.groundAt(x, z),
			eyes: (who) => people.get(keyOf(who, table))!.eyes,
		};
	}
	function settingOf(table: Timetable): Setting {
		const old = settings.get(table);
		if (old) return old;
		const { stage, people, things } = made.get(stageOf(table))!;
		const of = <T>(ids: Iterable<string>, all: Map<string, T>) =>
			new Map([...ids].map((id) => [id, all.get(keyOf(id, table))!]));
		const own = setting({
			table,
			plan: planOf(table),
			stage,
			people: of(table.people.keys(), people),
			things: of(table.things.keys(), things),
			spells: makers.spells,
		});
		settings.set(table, own);
		return own;
	}

	/** Lets go of what was made for the scenes of the work that was put last. */
	function forget() {
		for (const own of settings.values()) own.dispose();
		settings = new Map();
		prints.forget();
		portraits.clear();
	}

	return {
		clock,
		view,
		tables: () => tables,
		obey(order, now) {
			const here = tableAt(tables, clock.at(now));
			const plan = here && planOf(here);
			return obeyed(
				order,
				{ clock, view, tables: () => tables },
				{ last, plan },
				now,
			);
		},
		async put(judged, now, report) {
			const bodies = Object.fromEntries(
				judged.work.cast.map(({ id, person }) => [id, makers.body(person)]),
			);
			// (If this fails, all stays as it was.)
			const next = timetables(judged, registered, {
				bodies,
				...(saying && { saying }),
				...(prelude !== undefined && { prelude }),
			});
			const mine = ++turn;
			[work, tables] = [judged.work, next];
			all = withOwn(work, registered);
			forget();
			last = undefined;
			clock.change(tables, now);
			gather();
			// The scene that is to be seen now comes first.
			const first = tableAt(tables, clock.at(now));
			const order = new Map(
				[...(first ? [first] : []), ...tables].map((table) => [
					stageOf(table),
					table,
				]),
			);
			const current = () => mine === turn;
			const reportCurrent =
				report &&
				((progress: ShowPreparation) => {
					if (current() && !gone) report(progress);
				});
			const stages = [...order].map(([key, table]) => ({
				name: table.stage,
				steps: report ? Object.keys(planOf(table).shots).length + 1 : 0,
				prepare: (stageReady?: (done: number) => void) =>
					prepared(made.get(key)!, stageReady),
			}));
			await prepareStages(stages, current, reportCurrent);
			if (current())
				await prepareMotion(tables, settingOf, current, reportCurrent);
			await prints.prepare(tables, current);
		},
		resize(...now) {
			sizes.show(now);
		},
		draw(second, picture) {
			if (Number.isNaN(second)) throw new RangeError("the time is no number");
			const table = tableAt(tables, second);
			const own = table && made.get(stageOf(table));
			if (gone || !table || !own || own.ready < own.came) return;
			const { objects, air, set, standing, shines, lighting } =
				settingOf(table);
			const { stage } = own;
			only(objects, stage.actors);
			only(air, stage.air);
			const scene = set(second);
			const plan = planOf(table);
			view.enter(table.scene);
			const heights = heightsOn(table);
			const portrait = picture && picture.width < picture.height;
			const fitted = portrait
				? portraits.frame(
						second,
						table,
						scene,
						plan,
						heights,
						picture.width / picture.height,
						work!.props,
					)
				: undefined;
			// (An upright picture into which not all fits has the wide one across it.)
			const aspect = sizes.fit(
				stage,
				picture && {
					width: picture.width,
					height:
						portrait && !fitted
							? Math.round(picture.width / WIDE)
							: picture.height,
				},
			);
			const seenFrom = fitted ?? view.seen(scene, plan, heights);
			const cue = lighting(scene, seenFrom, aspect, second);
			prints.show(table, stage, { second, hour: scene.hour });
			stage.draw(
				seenFrom,
				second,
				scene.hour,
				standing(scene),
				turnedIn(scene),
				shines(second),
				cue,
			);
			last = { second, table, scene, shot: view.shotOf(scene, plan) };
			return last;
		},
		marks() {
			const size = sizes.shown();
			if (!last || !size) return [];
			const plan = planOf(last.table);
			const heights = heightsOn(last.table);
			return marksIn(
				plan.marks,
				view.seen(last.scene, plan, heights),
				size[0] / size[1],
				heights.groundAt,
			);
		},
		dispose() {
			turn++;
			gone = true;
			renderer.domElement.removeEventListener("webglcontextlost", loses);
			forget();
			for (const own of made.values()) {
				release(own);
				own.stage.dispose();
			}
			made.clear();
		},
	};
}
