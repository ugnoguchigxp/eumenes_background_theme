/**
 * Where one may stand on each stage of a work, as large and as furnished as the work has it, and between which of these
 * places one walks how long: to be chosen from before a scene is written.
 */
import {
	type Judgement,
	type Registered,
	type Spot,
	withOwn,
} from "../../src/play";
import { known, type StagePlan } from "../../src/play/registered";
import { paced, routeOf, walked } from "../../src/play/ways";
import { namesIn } from "../play/japanese";
import type { Acting } from "./rules";

/** Metres between two who stand apart and are seen over each other's shoulders, and from where on one walks along with somebody. */
const [NEAR, APART, FAR] = [1.5, 3.5, 3];
/** So many letters are said in a second. */
const LETTERS = 6.6;

const gap = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function waysIn(plan: StagePlan, body: Acting["bodies"][string]) {
	const names = Object.keys(plan.marks);
	return names.flatMap((a, i) =>
		names.slice(i + 1).flatMap((b) => {
			const route = routeOf(plan, a, b);
			if (!route) return [];
			const { line } = route;
			const steps = walked(line, 0, 0, 0, paced(body));
			// (To turn before one goes, and as one is there, is told of by nobody.)
			const { when, gone } = steps.at(-1)!;
			return [{ a, b, far: gap(line[0]!, line.at(-1)!), gone, when }];
		}),
	);
}

export function marksOf(
	{ work }: Judgement,
	registered: Registered,
	{ bodies }: Pick<Acting, "bodies">,
): string {
	const { stages } = withOwn(work, registered);
	const nameOf = namesIn(work);
	const body = Object.values(bodies)[0]!;
	const used = [...new Set(work.scenes.map(({ stage }) => stage))];
	return used
		.map((stage) => {
			const plan = known(stages, stage, "stage");
			const scenes = work.scenes.filter((it) => it.stage === stage);
			const marks = Object.entries(plan.marks).map(
				([name, { at, means }]) =>
					`   ${name}  ${at.map((it) => it.toFixed(1)).join(", ")}  ${means}`,
			);
			const ways = waysIn(plan, body)
				.filter(({ far }) => far >= NEAR)
				.toSorted((p, q) => q.far - p.far)
				.map(({ a, b, far, gone, when }) => {
					const does = [
						...(far >= FAR ? ["付いていく"] : []),
						...(far <= APART ? ["肩越し"] : []),
						...(gone > 1.3 * far ? ["回り道"] : []),
					];
					return `   ${a} ↔ ${b}  ${far.toFixed(1)} m、歩くと ${when.toFixed(0)}秒・${Math.round((when * LETTERS) / 5) * 5}字（${does.join("・")}）`;
				});
			return [
				`\n## ${nameOf(stage)}（${stage}）：${scenes.map(({ title }) => title).join("、")}`,
				"立ち位置（x, z。m。z が大きいほど、見る側に近い）",
				...marks,
				"離れている組（1.5 m より近い組は、隣に立つ2人）",
				...ways,
				`見る場所：${Object.keys(plan.shots).join(" ")}`,
			].join("\n");
		})
		.join("\n");
}
