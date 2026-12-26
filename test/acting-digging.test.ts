/** Somebody digs: their hands stay on the shovel, its blade is in the ground as it is trodden down, and nothing slides or leaps. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { shovelIn } from "../scripts/play/acting/digging";
import { deepIn } from "../scripts/play/acting/trunk";
import { Bones } from "../scripts/play/acting/turns";
import { STROKE, STROKES } from "../src/algorithms/strokes";
import { RAISED } from "../src/play/digging";
import { createDughole } from "../src/props/dughole";
import { FLUNG } from "../src/props/dughole/shape";
import { palmOf, placed, soleOf } from "./acting.fixture";
import {
	extremes,
	middleOf,
	PICTURE,
	played,
	type Thing,
	things,
} from "./acting-two.fixture";

Object.assign(things, { dughole: createDughole() });
const SIDES = ["left", "right"] as const;
/** Who digs: all that are far from the middle, and those whose clothes are wide or long. */
const diggers: Record<string, Record<string, unknown>> = {
	...extremes,
	stout: { seed: 23, sex: 1, age: 50, body: { weight: 3 } },
	apron: { seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } },
	king: {
		seed: 3015,
		sex: 1,
		age: 52,
		costume: "medieval.king",
		blend: "northEuropean",
		body: { height: 2, weight: 2.8, muscle: 1 },
	},
};
const names = Object.keys(diggers);
/** One digs who has it from the start, and one who was handed it. */
function dug(who: string, handed = false) {
	const own = diggers[who]!;
	const other = extremes.old;
	const s = played(
		handed ? [other, own] : [own, other],
		[
			...(handed
				? [{ do: "give", who: "one", what: "shovel", to: "two" }]
				: []),
			{
				do: "use",
				who: handed ? "two" : "one",
				what: "shovel",
				how: "dig",
				on: "dughole",
			},
		],
		{
			one: "here",
			two: "beside",
			shovel: "one",
			dughole: handed ? "beside" : "here",
		},
	);
	const id = handed ? ("two" as const) : ("one" as const);
	const move = s.moves
		.get(id)!
		.moves.find((it) => it.act === "use" && it.how === "dig")!;
	return { s, id, one: s.cast[id], from: move.from, to: move.to };
}
const shovel = things["shovel" as Thing];
const report = (...it: unknown[]) => process.env.ACTING && console.log(...it);

test.each(
	names.flatMap((who) => [[who, false] as const, [who, true] as const]),
)(
	"hands stay on it, and no part leaps or slides: %s, handed to them: %s",
	(who, handed) => {
		const { s, id, one, from, to } = dug(who, handed);
		const palms = SIDES.map((side) => palmOf(one, side));
		const soles = SIDES.map((side) => soleOf(one, side));
		const most: Record<string, [number, number]> = {};
		const put = (key: string, much: number, second: number) => {
			if (!(much <= (most[key]?.[0] ?? -1))) most[key] = [much, second - from];
		};
		const last = new Map<string, Vector3>();
		const stood = new Map<string, Float32Array>();
		for (
			let second = from - PICTURE;
			second < to + 2 * PICTURE;
			second += 1 / 60
		) {
			const { now, acted } = s.at(id, second);
			const body = placed(one, acted);
			if (acted.holds) {
				const it = shovelIn({ grips: shovel.grips, used: shovel.uses!.dig! });
				// (The other way round, each hand has what is the other's.)
				if (now.turned) [it.low, it.top] = [it.top, it.low];
				const back = acted.holds.clone().invert();
				for (const [k, side] of SIDES.entries()) {
					const palm = middleOf(body.shape(palms[k]!)).applyMatrix4(back);
					const on = palm.clone().sub(it.bar);
					const top = side === it.top;
					const axis = top
						? new Vector3()
								.crossVectors(it.along, new Vector3(0, 1, 0))
								.normalize()
						: it.along;
					const along = on.dot(axis);
					const off = on.addScaledVector(axis, -along).length();
					const thick = (top ? it.thick.bar : it.thick.shaft) / 2;
					put(top ? "bar" : "shaft", Math.abs(off - thick), second);
				}
			}
			for (const name of ["left_hand", "right_hand", "head", "hips"]) {
				const is = body.joint(name);
				const was = last.get(name);
				if (was) put(name.replace(/.*_/, ""), is.distanceTo(was), second);
				last.set(name, is);
			}
			for (const [k, side] of SIDES.entries()) {
				const at = body.shape(soles[k]!);
				const was = stood.get(side);
				if (acted.down[side] && was) {
					let least = Infinity;
					for (let v = 0; v < at.length; v += 3)
						if (at[v + 1]! < 0.004)
							least = Math.min(
								least,
								Math.hypot(at[v]! - was[v]!, at[v + 2]! - was[v + 2]!),
							);
					if (least < Infinity) put("slides", least, second);
				}
				if (acted.down[side]) stood.set(side, at);
				else stood.delete(side);
			}
		}
		report(
			who,
			handed,
			Object.fromEntries(
				Object.entries(most).map(([k, [a, b]]) => [
					k,
					`${a.toFixed(4)} at ${b.toFixed(2)}`,
				]),
			),
		);
		const line = {
			bar: 0.02,
			shaft: 0.01,
			// (Whoever was handed it has it the other way round, and it goes further from hand to hand.)
			hand: handed ? 0.085 : 0.05,
			head: 0.03,
			hips: 0.02,
			slides: 0.001,
		};
		expect(
			Object.entries(line).flatMap(([key, much]) =>
				(most[key]?.[0] ?? 0) < much ? [] : [`${key}: ${most[key]}`],
			),
		).toEqual([]);
	},
	60_000,
);

test.each(names)(
	"its blade goes into the ground where the hole is, a foot is on it as it does, and what it flings leaves from there: %s",
	(who) => {
		const { s, id, one, from } = dug(who);
		const own = shovel.uses!.dig!.at;
		const it = shovelIn({ grips: shovel.grips, used: shovel.uses!.dig! });
		/** Where the shovel is then, so far up from its point, and the foot, both from the middle of the hole. */
		const at = (t: number, up = 0) => {
			const { acted, around, now } = s.at(id, from + RAISED + STROKE + t);
			const from_ = around.lying("dughole", now.use!.lies!).invert();
			return {
				blade: new Vector3(...own)
					.addScaledVector(it.along, -up)
					.applyMatrix4(acted.holds!)
					.applyMatrix4(from_),
				foot: placed(one, acted).joint("right_foot").applyMatrix4(from_),
			};
		};
		const struck = at(STROKES.strikes).blade;
		const { blade: sunk } = at(STROKES.sunk);
		const { blade: shoulder, foot } = at(STROKES.sunk, 0.262);
		const { blade: pan } = at(STROKES.flings, 0.13);
		report(who, { struck, sunk, shoulder, foot, pan });
		const middle = ({ x, z }: Vector3) => Math.hypot(x, z);
		expect(struck.y).toBeLessThan(-0.05);
		expect(sunk.y).toBeLessThan(-0.15);
		expect(Math.max(middle(struck), middle(sunk))).toBeLessThan(0.1);
		// (The ankle is over the shoulder of the blade, and the ball of the foot on that.)
		expect(Math.hypot(foot.x - shoulder.x, foot.z - shoulder.z)).toBeLessThan(
			0.2,
		);
		expect(foot.y - shoulder.y).toBeWithin(0.02, 0.2);
		expect(pan.distanceTo(new Vector3(...FLUNG.at))).toBeLessThan(0.22);
	},
	60_000,
);

test.each(names)(
	"no palm goes into what they wear: %s",
	(who) => {
		const { s, id, one, from, to } = dug(who);
		const { built } = one;
		const palms = SIDES.map((side) => palmOf(one, side));
		const stands = new Bones(built, built.idle.at(0));
		const worst = { much: -Infinity, at: 0 };
		const way = { much: -Infinity, at: 0 };
		for (let second = from + 0.05; second < to; second += 0.09) {
			const { acted } = s.at(id, second);
			const body = placed(one, acted);
			const back = acted.root.clone().invert();
			const turn = stands
				.turn("spine_2")
				.multiply(acted.bones.turn("spine_2").invert());
			for (const palm of palms) {
				const at = body.shape(palm);
				for (let i = 0; i < at.length; i += 3) {
					const place = new Vector3()
						.fromArray(at, i)
						.applyMatrix4(back)
						.sub(acted.bones.at("spine_2"))
						.applyQuaternion(turn)
						.add(stands.at("spine_2"));
					const much = deepIn(built.trunk, place);
					const digs = second - from > RAISED && to - second > 1.1;
					const most = digs ? worst : way;
					if (much > most.much)
						Object.assign(most, { much, at: second - from });
				}
			}
		}
		report(who, worst, way);
		expect(worst.much < 0.01 ? "" : `${worst.at}: ${worst.much}`).toBe("");
		// (On their way there and back it is as they carry it.)
		expect(way.much < 0.06 ? "" : `${way.at}: ${way.much}`).toBe("");
	},
	60_000,
);
