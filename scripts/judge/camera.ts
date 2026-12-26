/**
 * How a work is taken, scene by scene, for whoever writes it: which cuts it comes to, how long one sees the same picture,
 * and which walks the camera does not go along with, and why. What there is to be done about it is in the tale skill.
 */
import {
	type Body,
	type Judgement,
	type Registered,
	type Timetable,
	timetables,
} from "../../src/play";
import { filmings, namesIn } from "../play/japanese";

/** Metres of a walk that is worth going along with. */
const FAR = 3;
/** Seconds of a scene after which one wants to see it taken otherwise than from where the stage's shots are, and of one picture. */
const [LONG, SAME] = [20, 15];

type Cut = Timetable["shots"][number] & { to: number };
type Scene = Judgement["work"]["scenes"][number];
type Beat = Scene["beats"][number];

const cutsOf = ({ shots, to }: Timetable): Cut[] =>
	shots
		.map((it, i) => ({ ...it, to: shots[i + 1]?.from ?? to }))
		.filter((it) => it.to - it.from > 0.05);
const seconds = (all: readonly Cut[]) =>
	all.reduce((sum, { from, to }) => sum + to - from, 0);
/** It goes somewhere by itself: along with somebody, or nearer. */
const goes = ({ camera }: Cut) => !!camera?.way || camera?.how === "push-in";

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
};
export function takenIn(
	judged: Judgement,
	registered: Registered,
	bodies: Readonly<Record<string, Body>>,
): Taken[] {
	const { scenes } = judged.work;
	return timetables(judged, registered, { bodies }).map((table) => {
		const scene = scenes.find(({ id }) => id === table.scene)!;
		const cuts = cutsOf(table);
		const missed = [...table.people].flatMap(([who, { moves }]) =>
			moves.flatMap((it) => {
				if (it.act !== "walk") return [];
				const [a, b] = [it.steps[0]!.at, it.steps.at(-1)!.at];
				const metres = Math.hypot(b[0] - a[0], b[1] - a[1]);
				if (metres < FAR) return [];
				const along = cuts.some(
					({ from, to, camera, of }) =>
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
		return { scene: table.scene, long: table.to - table.from, cuts, missed };
	});
}

/** All of it for people to read. */
export function cameraOf(judged: Judgement, all: readonly Taken[]): string {
	const { work } = judged;
	const nameOf = namesIn(work);
	const said = ({ shot, of, camera, from, to }: Cut) => {
		const whos = [...new Set(of?.heads.map(({ who }) => nameOf(who)))];
		const how = camera
			? filmings[camera.how]
			: whos.length
				? "寄って見せる"
				: `「${nameOf(shot)}」のまま`;
		return `${(to - from).toFixed(0)}秒 ${how}${whos.length ? `（${whos.join("・")}）` : ""}`;
	};
	const scenes = all.map(({ scene, long, cuts, missed }, i) => {
		const { title, stage } = work.scenes.find(({ id }) => id === scene)!;
		const same = cuts.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0];
		const still = cuts.filter((it) => !goes(it));
		const worst = still.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0];
		const warned = [
			...missed.map(
				({ who, metres, why, others }) =>
					`${nameOf(who)}が ${metres.toFixed(0)} m 歩くのに、付いていかない：${why}${others ? `（${others.map(nameOf).join("・")}）` : ""}`,
			),
			...(long > LONG && !cuts.some(({ camera }) => camera)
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
		const own = cuts.filter(({ camera }) => camera?.how === how);
		return `${name} ${own.length}回・${seconds(own).toFixed(0)}秒`;
	});
	const part = (100 * seconds(cuts.filter(goes))) / (seconds(cuts) || 1);
	return [
		`絵 ${cuts.length}枚。${counted.join("、")}。カメラが動いている秒 ${part.toFixed(0)}%。`,
		...scenes,
	].join("\n");
}
