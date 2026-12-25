import { expect, test } from "bun:test";
import { settled } from "../scripts/people/asked";
import { dresser } from "../scripts/people/dress";
import { hairdresser, hairKinds } from "../scripts/people/hair";
import {
	dirOf,
	downOf,
	headReader,
	roundOf,
} from "../scripts/people/hair-head";
import { isShaped, shapes } from "../scripts/people/hat-shapes";
import { model } from "./people.fixture";

type P = readonly [number, number, number];
/** How far out a shape reaches from `from` that way; 0 where it is not met. */
function reach(
	{ at, index }: { at: Float32Array; index: ArrayLike<number> },
	[cx, cy, cz]: P,
	[x, y, z]: P,
) {
	let far = 0;
	for (let i = 0; i < index.length; i += 3) {
		const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
		const [ax, ay, az] = [at[a]! - cx, at[a + 1]! - cy, at[a + 2]! - cz];
		if (ax * x + ay * y + az * z < 0) continue;
		const [ex, ey, ez] = [
			at[b]! - cx - ax,
			at[b + 1]! - cy - ay,
			at[b + 2]! - cz - az,
		];
		const [fx, fy, fz] = [
			at[c]! - cx - ax,
			at[c + 1]! - cy - ay,
			at[c + 2]! - cz - az,
		];
		const [px, py, pz] = [y * fz - z * fy, z * fx - x * fz, x * fy - y * fx];
		const det = ex * px + ey * py + ez * pz;
		if (Math.abs(det) < 1e-12) continue;
		const u = -(ax * px + ay * py + az * pz) / det;
		if (u < 0 || u > 1) continue;
		const [qx, qy, qz] = [
			-(ay * ez - az * ey),
			-(az * ex - ax * ez),
			-(ax * ey - ay * ex),
		];
		const v = (x * qx + y * qy + z * qz) / det;
		if (v < 0 || u + v > 1) continue;
		far = Math.max(far, (fx * qx + fy * qy + fz * qz) / det);
	}
	return far;
}

/** How far out the hat is, by each step of so many degrees down and round. */
const STEP = 4;
const cell = (down: number, round: number) =>
	Math.round(down / STEP) * 100 + (((Math.round(round / STEP) % 90) + 90) % 90);

const { rig, dress } = dresser(model);
const read = headReader(model, rig);
const comb = hairdresser(model, rig);
// (These four are the closest, the flattest, the steepest and the highest; the others lie between.)
const hats = process.env.HATS?.split(",") ?? [
	"cap",
	"strawHat",
	"kasa",
	"toque",
];

test.each(hats.map((hat, h) => [hat, h] as const))(
	"no hair of any kind comes through %s",
	(hat, h) => {
		const through: string[] = [];
		if (!isShaped(hat)) return;
		for (const sex of [-0.8, 0.8]) {
			const wish = { seed: 5, sex, age: 34, look: { beard: "none" } } as const;
			const { made } = dress(settled(wish));
			const skull = read(made, []);
			const [front, side] = shapes[hat].sits;
			const dressed = (kind: string) =>
				comb(made, settled({ ...wish, hair: { kind, hat, bald: "none" } }), []);
			const cover = dressed("buzz").find(({ name }) => name === "hat")!;
			const far = new Map<number, number>();
			for (let down = 0; down <= side + 12; down += STEP)
				for (let round = -180; round < 180; round += STEP)
					// Behind, the brim is lower than the middle of the head, and hair lies under it.
					if (down < front - 4 || Math.abs(round) <= 84)
						far.set(
							cell(down, round),
							reach(cover, skull.c, dirOf(down, round)),
						);
			for (const [k, { name: kind }] of hairKinds.entries()) {
				// Every kind under every hat, on a woman's head or a man's in turn.
				if ((k + h) % 2 === (sex < 0 ? 0 : 1)) continue;
				const hair = dressed(kind).find(({ name }) => name === "hair");
				let worst = 0;
				for (let v = 0; v < (hair?.at.length ?? 0); v += 3) {
					const p = [0, 1, 2].map((i) => hair!.at[v + i]! - skull.c[i]!) as [
						number,
						number,
						number,
					];
					const d = Math.hypot(...p);
					const way = p.map((n) => n / d) as [number, number, number];
					const out = far.get(cell(downOf(way), roundOf(way)));
					if (out) worst = Math.max(worst, d - out);
				}
				if (worst > 0.004)
					through.push(
						`${hat} ${kind} ${sex}: ${(worst * 1000).toFixed(0)} mm`,
					);
			}
		}
		expect(through).toEqual([]);
	},
	60_000,
);
