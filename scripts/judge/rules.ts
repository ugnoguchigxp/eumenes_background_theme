/**
 * What of a work can be worked out without drawing it: where nobody is heard, whether whoever speaks is in the picture
 * and how large their face is in it, how long each picture stands, and who and what is there for nothing. (Of three.js
 * only its numbers are used.)
 */
import { PerspectiveCamera, Vector3 } from "three";
import {
	lulls,
	sceneAt,
	silences,
	timetables,
	type Body,
	type Judgement,
	type Registered,
	type Timetable,
} from "../../src/play";
import { madeOf, withOwn } from "../../src/play/own-stages";
import { known } from "../../src/play/registered";
import { createView } from "../../src/player/view";
import { nameOf } from "../play/japanese";

/** Seconds of silence that are too many. */
const QUIET = 5;
/** The share of the time of speaking in which the speaker's face should be in the picture. */
const FACED = 0.95;
/**
 * A face that is less high than this part of the picture is small. In the works of the first measurement it was 2.5 to
 * 5.2% high wherever the whole stage was seen, and 7.1% or more wherever those who act were seen from near.
 */
const SMALL = 0.06;
/** How much wider a picture is than high: the shots are laid out for this. */
const WIDE = 16 / 9;
/** Seconds between two looks at whoever speaks. */
const STEP = 0.1;

export type Acting = {
	/** How each of the cast moves, by their ids. */
	bodies: Readonly<Record<string, Body>>;
	/** Metres from the ground to their eyes, and from their chin to the top of their head. */
	eyes: Readonly<Record<string, number>>;
	heads: Readonly<Record<string, number>>;
	/** How high the ground of a stage is. */
	groundAt(
		stage: string,
		x: number,
		z: number,
		values?: Readonly<Record<string, unknown>>,
	): number;
};
/** So many seconds of a speaker in a shot, their face so high as this part of the picture. */
type Glimpse = { shot: string; size: number; long: number };
type Rules = {
	/** Seconds that the work takes. */
	plays: number;
	/** Where nobody is heard: how often for longer than five seconds, and the longest of all. A `wait` is no silence. */
	quiet: { many: number; longest: number };
	/** Seconds in which nobody speaks, walks or lifts, a `wait` or not: all of them together, and the longest. */
	still: { all: number; longest: number };
	/**
	 * Seconds in which somebody speaks, and what was seen of their faces then: the moments of it, and what they add up
	 * to (`sized`).
	 */
	faces: { spoken: number; glimpses: Glimpse[] } & ReturnType<typeof sized>;
	/** Seconds that each picture stands, one after the other: between two of them it is cut. */
	pictures: number[];
	/** What is done, one after the other. */
	done: string[];
	/** The names of those of the cast and the things that never do anything and are never touched. */
	unused: string[];
};

export function rulesOf(
	judged: Judgement,
	registered: Registered,
	acting: Acting,
): Rules {
	const tables = timetables(judged, registered, { bodies: acting.bodies });
	return {
		plays: tables.at(-1)?.to ?? 0,
		quiet: quietIn(tables, judged),
		still: stillIn(tables),
		faces: facesIn(tables, withOwn(judged.work, registered), {
			...acting,
			groundAt(stage, x, z) {
				const { like, values } = madeOf(judged.work, stage);
				return acting.groundAt(like, x, z, values);
			},
		}),
		pictures: picturesIn(tables),
		done: eventsOf(judged).map((it) =>
			"how" in it && it.how ? `${it.do} ${it.how}` : it.do,
		),
		unused: unusedIn(judged),
	};
}

const eventsOf = ({ work }: Judgement) =>
	work.scenes.flatMap(({ beats }) => beats.flatMap(({ events }) => events));

function quietIn(tables: readonly Timetable[], judged: Judgement) {
	const all = silences(tables, judged.work, 0).map(({ from, to }) => to - from);
	return {
		many: all.filter((long) => long > QUIET).length,
		longest: Math.max(0, ...all),
	};
}

function stillIn(tables: readonly Timetable[]) {
	const all = lulls(tables, 0).map(({ from, to }) => to - from);
	return {
		all: all.reduce((sum, long) => sum + long, 0),
		longest: Math.max(0, ...all),
	};
}

/** The part of what is done in two works that is the same in both, in the same order: 1, if there is no difference. */
export function alike(one: readonly string[], other: readonly string[]) {
	let row = Array<number>(other.length + 1).fill(0);
	for (const done of one) {
		const next = [0];
		for (const [i, it] of other.entries())
			next.push(
				done === it ? row[i]! + 1 : Math.max(row[i + 1]!, next.at(-1)!),
			);
		row = next;
	}
	return (2 * row.at(-1)!) / (one.length + other.length);
}

/** Whether eyes are within the angle of the shot; what may stand before them is not looked at. */
function facesIn(
	tables: readonly Timetable[],
	{ stages }: Registered,
	{ eyes, heads, groundAt }: Acting,
) {
	const view = createView();
	const camera = new PerspectiveCamera();
	camera.aspect = WIDE;
	const point = new Vector3();
	const seen: Glimpse[] = [];
	let spoken = 0;
	for (const table of tables) {
		const plan = known(stages, table.stage, "stage");
		for (const { who, from, to } of table.words) {
			if (who === undefined) continue;
			spoken += to - from;
			const many = Math.ceil((to - from) / STEP);
			const long = (to - from) / many;
			for (let i = 0; i < many; i++) {
				const scene = sceneAt(table, from + (i + 0.5) * long);
				const [x, z] = scene.people.get(who)!.at;
				const {
					eye,
					to: aim,
					fov,
				} = view.seen(scene, plan, {
					groundAt: (x, z) => groundAt(table.stage, x, z),
					eyes: (id) => eyes[id]!,
				});
				camera.fov = fov;
				camera.position.set(...eye);
				camera.lookAt(...aim);
				camera.updateProjectionMatrix();
				camera.updateMatrixWorld();
				point.set(x, groundAt(table.stage, x, z) + eyes[who]!, z);
				// How far before the camera: a face is as large on the picture wherever in it it is.
				const off = -point.applyMatrix4(camera.matrixWorldInverse).z;
				point.applyMatrix4(camera.projectionMatrix);
				if (Math.max(...point.toArray().map(Math.abs)) > 1) continue;
				const size = heads[who]! / (2 * off * Math.tan((fov * Math.PI) / 360));
				seen.push({ shot: scene.shot, size, long });
			}
		}
	}
	return { spoken, glimpses: seen, ...sized(seen) };
}

const seconds = (all: readonly Glimpse[]) =>
	all.reduce((sum, { long }) => sum + long, 0);
/**
 * Of the moments in which a speaker's eyes are in the picture: how long they are together, how long of that the face is
 * small, and how high it is in the middle of it (for half of the time as high as this or less; 0, if never seen).
 */
function sized(all: readonly Glimpse[]) {
	const seen = seconds(all);
	let half = seen / 2;
	const middle = all
		.toSorted((a, b) => a.size - b.size)
		.find(({ long }) => (half -= long) <= 0);
	return {
		seen,
		small: seconds(all.filter(({ size }) => size < SMALL)),
		size: middle?.size ?? 0,
	};
}

/** A picture stands as long as the stage, the time of day and the shot stay the same. */
function picturesIn(tables: readonly Timetable[]) {
	const all = tables.flatMap(({ stage, time, shots, to }) =>
		shots
			// (Of those of one moment the last holds, and one at the very end is never seen.)
			.filter(({ from }, i) => from < to && shots[i + 1]?.from !== from)
			.map(({ from, ...seen }) => ({
				from,
				key: `${stage} ${time} ${JSON.stringify(seen)}`,
			})),
	);
	const cuts = all.filter(({ key }, i) => key !== all[i - 1]?.key);
	return cuts.map(
		({ from }, i) => (cuts[i + 1]?.from ?? tables.at(-1)!.to) - from,
	);
}

/** What lies in a thing that gets opened is there to be found, and so counts as used. */
function unusedIn(judged: Judgement) {
	const events = eventsOf(judged);
	const used = new Set(
		events.flatMap((it) => [
			"who" in it ? it.who : undefined,
			"what" in it ? it.what : undefined,
			it.do === "give" || it.do === "gesture" ? it.to : undefined,
			it.do === "together" ? it.with : undefined,
			it.do === "use" || it.do === "cast" || it.do === "sit"
				? it.on
				: undefined,
			it.do === "cast" ? it.into : undefined,
		]),
	);
	const opened = new Set(
		events.flatMap((it) =>
			it.do === "open" || it.do === "comeOpen" ? [it.what] : [],
		),
	);
	for (const { opening } of judged.scenes)
		for (const [inner, box] of opening?.within ?? [])
			if (opened.has(box)) used.add(inner);
	const { cast, props } = judged.work;
	return [...cast, ...props]
		.filter(({ id }) => !used.has(id))
		.map(({ id, name }) => name || id);
}

const middle = (all: readonly number[]) =>
	all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;
const percent = (part: number, whole: number, digits = 0) =>
	whole ? `${((100 * part) / whole).toFixed(digits)}%` : "";
const sizeOf = ({ seen, size }: ReturnType<typeof sized>) =>
	percent(size, seen ? 1 : 0, 1);

/** The values of all the works as tables for people to read: all of them together, then each. */
export function report(all: readonly { name: string; rules: Rules }[]): string {
	const row = (...cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
	const rules = all.map((one) => one.rules);
	const quiet = rules.map((it) => it.quiet.longest);
	const pictures = rules.flatMap((it) => it.pictures);
	const speaking = rules.filter((it) => it.faces.spoken);
	const glimpses = rules.flatMap((it) => it.faces.glimpses);
	const faces = sized(glimpses);
	const sum = (of: (one: Rules) => number) =>
		rules.reduce((sum, one) => sum + of(one), 0);
	return `${[
		row("全体の値", "結果"),
		row("---", "---"),
		row("作品", rules.length),
		row("作品の秒（中央）", middle(rules.map((it) => it.plays)).toFixed(1)),
		row(
			"5秒を超えて誰も話さない所がある作品",
			rules.filter((it) => it.quiet.many).length,
		),
		row(
			"その所の数（合計）",
			sum((it) => it.quiet.many),
		),
		row(
			"1本で一番長い無言の秒（中央、最長）",
			`${middle(quiet).toFixed(1)}、${Math.max(...quiet).toFixed(1)}`,
		),
		row(
			"誰も話さず動かない時間の割合（間を含む）",
			percent(
				sum((it) => it.still.all),
				sum((it) => it.plays),
			),
		),
		row(
			"話す人の顔が絵に入る割合（全部の話す秒のうち）",
			percent(
				faces.seen,
				sum((it) => it.faces.spoken),
			),
		),
		row(
			"その割合が95%未満の作品（せりふのある作品のうち）",
			`${speaking.filter((it) => it.faces.seen < FACED * it.faces.spoken).length} / ${speaking.length}`,
		),
		row("話す人の顔の高さ（絵の高さに対して、話す時間の中央）", sizeOf(faces)),
		row(
			`顔の高さが${SMALL * 100}%未満で話す時間の割合`,
			percent(faces.small, faces.seen),
		),
		...[...new Set(glimpses.map(({ shot }) => shot))].map((shot) => {
			const own = sized(glimpses.filter((it) => it.shot === shot));
			return row(
				`見る場所「${nameOf(shot)}」：顔の高さの中央、話す時間の割合`,
				`${sizeOf(own)}、${percent(own.seen, faces.seen)}`,
			);
		}),
		row(
			"1つの絵の秒（最短、中央、最長）",
			[Math.min(...pictures), middle(pictures), Math.max(...pictures)]
				.map((it) => it.toFixed(1))
				.join("、"),
		),
		row(
			"切り替えの数（作品あたりの平均）",
			(sum((it) => it.pictures.length - 1) / rules.length).toFixed(1),
		),
		row(
			"使われない配役か小道具がある作品",
			rules.filter((it) => it.unused.length).length,
		),
		"",
		row(
			"作品",
			"秒",
			"5秒超の無言",
			"最長の無言",
			"動かない時間",
			"顔が入る",
			"顔の高さ（中央）",
			"小さい顔の時間",
			"話す秒",
			"絵の秒（最短、中央、最長）",
			"切り替え",
			"使われない物",
			"いちばん似た作品",
		),
		row(...Array<string>(13).fill("---")),
		...all.map(({ name, rules: { done, still, ...own } }) => {
			const { plays, quiet, faces, pictures, unused } = own;
			const [near] = all
				.filter((it) => it.name !== name)
				.map((it) => ({ name: it.name, same: alike(done, it.rules.done) }))
				.toSorted((a, b) => b.same - a.same);
			return row(
				name,
				plays.toFixed(1),
				quiet.many,
				quiet.longest.toFixed(1),
				percent(still.all, plays),
				percent(faces.seen, faces.spoken),
				sizeOf(faces),
				percent(faces.small, faces.seen),
				faces.spoken.toFixed(1),
				[Math.min(...pictures), middle(pictures), Math.max(...pictures)]
					.map((it) => it.toFixed(1))
					.join("、"),
				pictures.length - 1,
				unused.join("、"),
				near ? `${near.name} ${percent(near.same, 1)}` : "",
			);
		}),
	].join("\n")}\n`;
}
