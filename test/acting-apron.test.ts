/** Cloth that hangs about the legs: an apron over a kimono, a hem on both legs, and what becomes of it when they sit. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { parts } from "../scripts/people/wear-crossed";
import { sheet, strips } from "../scripts/people/wear-mesh";
import { planned } from "../scripts/play/acting/steps";
import { groundAt, player, placed, type Player } from "./acting.fixture";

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
	const walk = Array.from(
		{ length: 12 },
		(_, i) => from + ((i + 0.5) / 12) * (to - from),
	);
	for (const second of [0, ...walk]) {
		const { shape } = placed(actor, actor.at(second));
		expect(covered(all, shape(all.cloth))).toBeLessThan(0.04);
	}
});

/** How far the foremost of some corners is before the hips, round the height of the knees and across both thighs. */
function foremost(actor: Player, second: number, at: Float32Array) {
	const { yaw, at: here } = actor.scene(second).now;
	const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
	let far = -Infinity;
	for (let i = 0; i < at.length; i += 3) {
		const [x, z] = [at[i]! - here[0], at[i + 2]! - here[1]];
		const high = at[i + 1]! - groundAt(...here);
		if (Math.abs(high - 0.5) < 0.05 && Math.abs(x * c - z * s) < 0.13)
			far = Math.max(far, x * s + z * c);
	}
	return far;
}

test("cloth that hangs over both legs stays by them while they walk, and is not held out before them", () => {
	const who = { seed: 27, sex: -1, age: 72 };
	const actor = player({ ...who, wear: { top: "apronKimono" } });
	const cloth = actor.dressed.pieces.find(({ name }) => name === "apronKimono");
	const off = (second: number) => {
		const { shape } = placed(actor, actor.at(second));
		const [over, skin] = [shape(cloth!), shape(actor.dressed.made)];
		return foremost(actor, second, over) - foremost(actor, second, skin);
	};
	const { from, to } = actor.table.events[1]!;
	const all = Array.from({ length: 19 }, (_, i) =>
		off(from + ((i + 1) / 20) * (to - from)),
	).toSorted((a, b) => a - b);
	// (Held out before a thigh as far as it hangs before it, it was 0.165 and 0.173.)
	expect(all[9]).toBeLessThan(0.135);
	expect(all[18]).toBeLessThan(0.15);
});

test("whoever has cloth wound round both legs comes as far in as long, with shorter steps", () => {
	const long = (top: string) => {
		const actor = player({ seed: 27, sex: -1, age: 40, wear: { top } });
		const { from, to } = actor.table.events[4]!;
		const { way } = actor.scene((from + to) / 2).now.walk!;
		const last = way.at(-1)!;
		const { steps } = planned(way, actor.built, groundAt).at(last.when);
		return { step: last.gone / steps, seconds: to - from };
	};
	const [kimono, shirt] = [long("kimono"), long("shirt")];
	expect(kimono.step).toBeLessThan(0.8 * shirt.step);
	expect(kimono.seconds).toBeCloseTo(shirt.seconds, 1);
});

const slim = { sex: 1, age: 18, body: { height: 3, weight: -3.5 } };

test("no calf comes out behind the kimono that is round it", () => {
	const actor = player({ seed: 32, ...slim, wear: { top: "kimono" } });
	const cloth = actor.dressed.pieces.find(({ name }) => name === "kimono")!;
	const hem = Math.min(...cloth.at.filter((_, i) => i % 3 === 1));
	/** How far the hindmost of some corners is behind the hips, a little over the hem. */
	const hindmost = (second: number, at: Float32Array, own: Float32Array) => {
		const { yaw, at: here } = actor.scene(second).now;
		let far = -Infinity;
		for (let i = 0; i < at.length; i += 3) {
			const high = own[i + 1]! - hem;
			if (high < 0.03 || high > 0.15) continue;
			const [x, z] = [at[i]! - here[0], at[i + 2]! - here[1]];
			far = Math.max(far, -x * Math.sin(yaw) - z * Math.cos(yaw));
		}
		return far;
	};
	const { from, to } = actor.table.events[4]!;
	const out = Array.from({ length: 24 }, (_, i) => {
		const second = from + ((i + 1) / 25) * (to - from);
		const { shape } = placed(actor, actor.at(second));
		const { made } = actor.dressed;
		return (
			hindmost(second, shape(made), made.at) -
			hindmost(second, shape(cloth), cloth.at)
		);
	});
	expect(Math.max(...out)).toBeLessThan(0);
});

test.each([
	["kimono", { top: "kimono" }],
	["longSkirt", { top: "tee", bottom: "longSkirt" }],
	["hakama", { top: "shortKimono", bottom: "hakama" }],
])(
	"the hem of the %s comes along when they sit and crouch, and does not end in the ground",
	(name, wear) => {
		const who = { seed: 11, sex: -1, age: 40, wear };
		const actor = player(who, {
			first: 1,
			beats: [
				[{ do: "walk", to: "shallows" }],
				[{ do: "startle", how: "down" }],
				[{ do: "pickUp", what: "peach" }],
			],
		});
		const cloth = actor.dressed.pieces.find((it) => it.name === name)!;
		const share = (second: number) => {
			const at = placed(actor, actor.at(second)).shape(cloth);
			let [all, under] = [0, 0];
			for (let i = 0; i < at.length; i += 3) {
				if (cloth.at[i + 1]! > 0.6) continue;
				all++;
				if (groundAt(at[i]!, at[i + 2]!) - at[i + 1]! > 0.05) under++;
			}
			return under / all;
		};
		const [sit, lift] = [1, 2].map((i) => {
			const { from, to } = actor.table.events[i]!;
			return Math.max(
				...Array.from({ length: 12 }, (_, k) =>
					share(from + ((k + 0.5) / 12) * (to - from)),
				),
			);
		});
		expect(sit).toBeLessThan(0.25);
		expect(lift).toBeLessThan(0.1);
	},
);

test("wide trousers take up the room that a coat over them has before the legs", () => {
	const slack = (bottom: string) =>
		player({
			seed: 38,
			sex: -1,
			age: 40,
			wear: { top: "tee", over: "longCoat", bottom },
		}).built.slack;
	expect(slack("palazzo")).toBeLessThan(slack("slim") - 2);
});
