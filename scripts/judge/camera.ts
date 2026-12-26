/**
 * How a work is taken, scene by scene, for whoever writes it: which cuts it comes to, how long one sees the same picture,
 * which walks the camera does not go along with, and why, and who is behind somebody else as they speak or walk. What there is to be done about it is in the tale skill.
 */
import {
	type CameraHow,
	type Judgement,
	madeOf,
	type Registered,
	sceneAt,
	type Timetable,
	timetables,
	withOwn,
} from "../../src/play";
import { filmed } from "../../src/player/camera";
import { filmings, namesIn } from "../play/japanese";
import { type Hidden, hiddenFrom } from "./hidden";
import type { Acting } from "./rules";

/** Metres of a walk that is worth going along with. */
const FAR = 3;
/** Seconds of a scene after which one wants to see it taken otherwise than from where the stage's shots are, and of one picture. */
const [LONG, SAME] = [20, 15];

type Cut = Timetable["shots"][number] & {
	to: number;
	/** What the camera does in it: not what it was to do, if there is no place for that. */
	how?: CameraHow;
};
type Scene = Judgement["work"]["scenes"][number];
type Beat = Scene["beats"][number];

type Bodies = Pick<Acting, "bodies" | "eyes" | "groundAt">;
function cutsOf(
	table: Timetable,
	work: Judgement["work"],
	{ stages }: Registered,
	{ eyes, groundAt }: Bodies,
): Cut[] {
	const { shots, stage } = table;
	const { like, values } = madeOf(work, stage);
	const heights = {
		groundAt: (x: number, z: number) => groundAt(like, x, z, values),
		eyes: (who: string) => eyes[who]!,
	};
	/** (Where nothing is to be had over a shoulder, it comes nearer to whoever goes on for long.) */
	const comesTo = (at: number): CameraHow | undefined => {
		const scene = sceneAt(table, at);
		const { camera } = scene;
		if (!camera) return undefined;
		const { long, ...asked } = camera;
		const taken = (camera: NonNullable<typeof scene.camera>) =>
			filmed({ ...scene, camera }, stages[stage]!, heights);
		if (taken(asked)) return camera.how;
		return long && taken(camera) ? "push-in" : undefined;
	};
	return shots
		.map((it, i) => ({ ...it, to: shots[i + 1]?.from ?? table.to }))
		.filter((it) => it.to - it.from > 0.05)
		.map((it) => ({ ...it, how: comesTo((it.from + it.to) / 2) }));
}
const seconds = (all: readonly Cut[]) =>
	all.reduce((sum, { from, to }) => sum + to - from, 0);
/** It goes somewhere by itself: along with somebody, or nearer. */
const goes = ({ how, camera }: Cut) =>
	how !== undefined && (!!camera?.way || how === "push-in");

/** What keeps the camera from going along with somebody. */
function why(who: string, scene: Scene, beat: Beat, walks: readonly string[]) {
	const { events } = beat;
	const others = events.flatMap((it) => {
		if (!("who" in it) || it.who === undefined || it.who === who) return [];
		if (it.do === "feel" || it.do === "look" || walks.includes(it.who))
			return [];
		return [it.who];
	});
	if (events.some((it) => it.do === "shot"))
		return { why: "その組に shot が書いてある" };
	if (scene.seen !== "by-rule") return { why: "場面に seen: by-rule が無い" };
	if (events.some((it) => it.do === "drift"))
		return { why: "同じ組で物が流れる" };
	if (others.length) return { why: "同じ組で、ほかの人も話すか動く", others };
	if (walks.length > 1)
		return { why: "2人が並ばずに歩く（beside で並べる）", others: walks };
	if (beat === scene.beats[0])
		return { why: "場面の頭の引きの絵の間に、歩き終わる" };
	return { why: "歩くのが短い" };
}

type Taken = {
	scene: string;
	long: number;
	cuts: Cut[];
	/** Walks that are not gone along with. */
	missed: {
		who: string;
		metres: number;
		why: string;
		others?: readonly string[];
	}[];
	hidden: Hidden[];
};
export function takenIn(
	judged: Judgement,
	registered: Registered,
	acting: Bodies,
): Taken[] {
	const { work } = judged;
	const { scenes } = work;
	const all = withOwn(work, registered);
	const { bodies } = acting;
	return timetables(judged, registered, { bodies }).map((table) => {
		const scene = scenes.find(({ id }) => id === table.scene)!;
		const cuts = cutsOf(table, work, all, acting);
		const missed = [...table.people].flatMap(([who, { moves }]) =>
			moves.flatMap((it) => {
				if (it.act !== "walk") return [];
				const [a, b] = [it.steps[0]!.at, it.steps.at(-1)!.at];
				const metres = Math.hypot(b[0] - a[0], b[1] - a[1]);
				if (metres < FAR) return [];
				const along = cuts.some(
					({ from, to, how, camera, of }) =>
						how &&
						camera?.way &&
						from < it.to &&
						to > it.from &&
						of?.heads.some((head) => head.who === who),
				);
				if (along) return [];
				const now = table.events.filter(
					({ from, to }) => from <= it.from + 0.01 && to > it.from,
				);
				const beat = scene.beats.find(({ id }) => id === now.at(-1)?.beat);
				if (!beat) return [];
				const walks = beat.events.flatMap((it) =>
					it.do === "walk" ? [it.who] : [],
				);
				return [{ who, metres, ...why(who, scene, beat, walks) }];
			}),
		);
		const hidden = hiddenFrom(table, work, all, acting);
		const long = table.to - table.from;
		return { scene: table.scene, long, cuts, missed, hidden };
	});
}

/** All of it for people to read. */
export function cameraOf(judged: Judgement, all: readonly Taken[]): string {
	const { work } = judged;
	const nameOf = namesIn(work);
	const said = ({ shot, of, how, camera, from, to }: Cut) => {
		const whos = [...new Set(of?.heads.map(({ who }) => nameOf(who)))];
		const taken = how
			? filmings[how]
			: whos.length
				? "寄って見せる"
				: `「${nameOf(shot)}」のまま`;
		const lost =
			camera && camera.how !== how ? `。${filmings[camera.how]}所が無い` : "";
		return `${(to - from).toFixed(0)}秒 ${taken}${whos.length ? `（${whos.join("・")}${lost}）` : ""}`;
	};
	const scenes = all.map(({ scene, long, cuts, missed, hidden }, i) => {
		const { title, stage } = work.scenes.find(({ id }) => id === scene)!;
		const same = cuts.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0];
		const still = cuts.filter((it) => !goes(it));
		const worst = still.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0];
		const warned = [
			...missed.map(
				({ who, metres, why, others }) =>
					`${nameOf(who)}が ${metres.toFixed(0)} m 歩くのに、付いていかない：${why}${others ? `（${others.map(nameOf).join("・")}）` : ""}`,
			),
			...hidden.map(
				({ who, by, from, to, does, words }) =>
					`${does === "says" ? "話す" : "歩く"}${nameOf(who)}が、${nameOf(by)}の後ろに ${(to - from).toFixed(1)}秒隠れる（場面の ${from.toFixed(0)}秒から${words ? `、「${words.slice(0, 14)}…」のころ` : ""}）`,
			),
			...(long > LONG && !cuts.some(({ how }) => how)
				? ["付いていく・肩越し・顔・寄るが、1つも無い"]
				: []),
			...(worst && worst.to - worst.from > SAME
				? [
						`動かない同じ絵が ${(worst.to - worst.from).toFixed(0)}秒続く：${said(worst)}。顔だけの組か、動きを挟む`,
					]
				: []),
		];
		return [
			`\n${i + 1}. ${title}（${nameOf(stage)}、${long.toFixed(0)}秒、いちばん長い絵 ${same ? (same.to - same.from).toFixed(0) : 0}秒）`,
			`   ${cuts.map(said).join(" → ")}`,
			...warned.map((it) => `   直す所：${it}`),
		].join("\n");
	});
	const cuts = all.flatMap((it) => it.cuts);
	const counted = Object.entries(filmings).map(([how, name]) => {
		const own = cuts.filter((it) => it.how === how);
		return `${name} ${own.length}回・${seconds(own).toFixed(0)}秒`;
	});
	const part = (100 * seconds(cuts.filter(goes))) / (seconds(cuts) || 1);
	return [
		`絵 ${cuts.length}枚。${counted.join("、")}。カメラが動いている秒 ${part.toFixed(0)}%。`,
		...scenes,
	].join("\n");
}
