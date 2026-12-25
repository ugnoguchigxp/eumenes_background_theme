/** An apron lies over the kimono under it, while whoever wears both stands and walks. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { parts } from "../scripts/people/wear-crossed";
import { sheet, strips } from "../scripts/people/wear-mesh";
import { player, placed, type Player } from "./acting.fixture";

const { x: left, y: top, wide, long } = strips.lapel;
const people = [
	{ seed: 5, sex: -1, age: 72 },
	{ seed: 7, sex: 1, age: 72 },
	{ seed: 28, sex: -1, age: 30, body: { weight: 2.4 } },
];

/** The corners of its triangles that belong to the apron, and those of the kimono below the waist. */
function layers({ dressed }: Player) {
	const cloth = dressed.pieces.find(({ name }) => name === "apronKimono")!;
	const layer = (v: number) => {
		const [x, y] = [cloth.uv[v * 2]! * sheet, cloth.uv[v * 2 + 1]! * sheet];
		const [across, along] = [(x - left) / wide, (y - top) / long];
		// (Without its rims, which are folded in behind it.)
		if (across > 0.03 && across < 0.97 && along > parts.apron && along < 0.97)
			return "apron";
		return x < strips.collar.x - 200 && cloth.at[v * 3 + 1]! < 0.95
			? "kimono"
			: "";
	};
	const of = (name: string) =>
		Array.from({ length: cloth.index.length / 3 }, (_, i) => [
			...cloth.index.subarray(i * 3, i * 3 + 3),
		]).filter((corners) => corners.every((v) => layer(v) === name));
	return { cloth, apron: of("apron"), kimono: of("kimono") };
}

/** How much of the apron is under the kimono, by up to three centimetres. */
function covered(
	{ apron, kimono }: ReturnType<typeof layers>,
	at: Float32Array,
) {
	const place = (corners: number[]) =>
		corners.map((v) => new Vector3().fromArray(at, v * 3));
	const middle = ([a, b, c]: Vector3[]) =>
		new Vector3()
			.add(a!)
			.add(b!)
			.add(c!)
			.multiplyScalar(1 / 3);
	const over = kimono.map((corners) => {
		const [a, b, c] = place(corners);
		const [e, f] = [b!.clone().sub(a!), c!.clone().sub(a!)];
		return { a: a!, e, f, middle: middle([a!, b!, c!]) };
	});
	let [all, under] = [0, 0];
	for (const corners of apron) {
		const spots = place(corners);
		const [a, b, c] = spots;
		const out = b!.clone().sub(a!).cross(c!.clone().sub(a!));
		const size = out.length();
		out.normalize();
		all += size;
		const from = middle(spots);
		const hit = over.some(({ a, e, f, middle }) => {
			if (middle.distanceToSquared(from) > 0.08 ** 2) return false;
			const h = out.clone().cross(f);
			const det = e.dot(h);
			if (Math.abs(det) < 1e-12) return false;
			const s = from.clone().sub(a);
			const u = s.dot(h) / det;
			const g = s.cross(e);
			const v = out.dot(g) / det;
			const far = f.dot(g) / det;
			return u >= 0 && v >= 0 && u + v <= 1 && far > 5e-4 && far < 0.03;
		});
		if (hit) under += size;
	}
	return under / all;
}

test.each(people)("no kimono comes out before its apron: %j", (who) => {
	const actor = player({ ...who, wear: { top: "apronKimono" } });
	const all = layers(actor);
	expect(all.apron.length).toBeGreaterThan(100);
	const { from, to } = actor.table.events[1]!;
	const walk = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => from + t * (to - from));
	for (const second of [0, ...walk]) {
		const { shape } = placed(actor, actor.at(second));
		expect(covered(all, shape(all.cloth))).toBeLessThan(0.04);
	}
});
