import { expect, test } from "bun:test";
import {
	arch,
	archHeight,
	vault,
	type Arch,
	type Mesh,
	type Vault,
} from "../src/algorithms/vault";
import { aloneOf } from "./alone";

const kinds: Record<string, Vault> = {
	barrel: { kind: "barrel", size: [5, 7], rise: 2.5 },
	pointedBarrel: { kind: "barrel", size: [5, 7], rise: 3.4, rough: 0.05 },
	groin: { kind: "groin", size: [4, 5], rise: 2 },
	flatGroin: { kind: "groin", size: [6, 4], rise: 1.4, rough: 0.05 },
	pointedGroin: { kind: "groin", size: [4, 4], rise: 2.8 },
	knights: {
		kind: "ribbed",
		size: [3.8, 5.6],
		rise: 3.22,
		sides: [3.1, 3.1],
		ribs: { wide: 0.24, deep: 0.27, moulding: "roll" },
		boss: 0.24,
	},
	tall: { kind: "ribbed", size: [8, 4], rise: 7, sides: [6.6, 5], rough: 0.04 },
	flat: { kind: "ribbed", size: [5, 5], rise: 2.2, sides: [1.6, 3], boss: 0 },
};
const all = Object.entries(kinds);

const at = ({ position }: Mesh, i: number) =>
	Array.from(position.subarray(i * 3, i * 3 + 3)) as [number, number, number];
const partOf = ({ extra }: Mesh, i: number) => extra.part!.data[i]!;
/** The triangles of some part of it, as numbers of corners. */
const facesOf = (mesh: Mesh, part?: number) =>
	Array.from({ length: mesh.index.length / 3 }, (_, i) =>
		Array.from(mesh.index.subarray(i * 3, i * 3 + 3)),
	).filter(([a]) => part === undefined || partOf(mesh, a!) === part) as [
		number,
		number,
		number,
	][];
const key = (p: readonly number[]) => p.map((v) => Math.round(v * 1e4)).join();
/** The heights at which the web lies over a place on the plan. */
function over(mesh: Mesh, x: number, z: number) {
	const found: number[] = [];
	for (const [a, b, c] of facesOf(mesh, 0)) {
		const [p, q, r] = [at(mesh, a), at(mesh, b), at(mesh, c)];
		const whole = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]);
		if (Math.abs(whole) < 1e-9) continue;
		const s = ((x - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (z - p[2])) / whole;
		const t = ((q[0] - p[0]) * (z - p[2]) - (x - p[0]) * (q[2] - p[2])) / whole;
		if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6)
			found.push(p[1] + s * (q[1] - p[1]) + t * (r[1] - p[1]));
	}
	return found;
}

test("the line of an arch is round, pointed or pressed flat by its rise", () => {
	for (const x of [0, 0.4, 1.3, 1.99])
		expect(archHeight(4, 2, x)).toBeCloseTo(Math.sqrt(4 - x * x), 9);
	for (const rise of [0.7, 2, 3.1, 7]) {
		expect(archHeight(4, rise, 0)).toBeCloseTo(rise, 9);
		expect(archHeight(4, rise, 2)).toBeCloseTo(0, 6);
		expect(archHeight(4, rise, -1.1)).toBe(archHeight(4, rise, 1.1));
	}
	// Two rounds that meet: at the crown the pointed one still climbs, the round one no more.
	const climb = (rise: number) =>
		(archHeight(4, rise, 0) - archHeight(4, rise, 1e-4)) / 1e-4;
	expect(climb(2)).toBeLessThan(1e-3);
	expect(climb(3)).toBeGreaterThan(0.4);
});

test.each(all)(
	"%s: every face is seen from below, and holds sound numbers",
	(_, values) => {
		const mesh = vault(values, 3);
		const { position, normal, uv, extra, index } = mesh;
		const corners = position.length / 3;
		expect(normal.length).toBe(corners * 3);
		expect(uv!.length).toBe(corners * 2);
		expect(extra.part!.data.length).toBe(corners);
		expect(Math.max(...index)).toBeLessThan(corners);
		for (const list of [position, normal, uv!])
			expect(list.every(Number.isFinite)).toBe(true);
		for (let i = 0; i < corners; i++)
			expect(Math.hypot(...normal.subarray(i * 3, i * 3 + 3))).toBeCloseTo(
				1,
				5,
			);
		const turned: string[] = [];
		for (const [a, b, c] of facesOf(mesh)) {
			const [p, q, r] = [at(mesh, a), at(mesh, b), at(mesh, c)];
			const u = q.map((v, k) => v - p[k]!) as [number, number, number];
			const v = r.map((w, k) => w - p[k]!) as [number, number, number];
			const face = [
				u[1] * v[2] - u[2] * v[1],
				u[2] * v[0] - u[0] * v[2],
				u[0] * v[1] - u[1] * v[0],
			];
			const long = Math.hypot(...face);
			for (const i of [a, b, c]) {
				const dot = face.reduce((s, f, k) => s + f * normal[i * 3 + k]!, 0);
				if (dot / long < 0.2)
					turned.push(
						`${partOf(mesh, i)} ${p} ${q} ${r}: ${normal.subarray(i * 3, i * 3 + 3)}`,
					);
			}
			if (partOf(mesh, a) === 0) expect(face[1]!).toBeLessThan(1e-9);
		}
		expect(turned).toEqual([]);
	},
);

test.each(all)(
	"%s: the web has no gap in it, and meets the next bay's",
	(_, values) => {
		const mesh = vault(values, 3);
		const [a, b] = [values.size[0] / 2, values.size[1] / 2];
		const edges = new Map<string, number>();
		for (const face of facesOf(mesh, 0))
			face.forEach((from, k) => {
				const pair = [from, face[(k + 1) % 3]!].map((i) => key(at(mesh, i)));
				const name = pair.toSorted().join(" ");
				edges.set(name, (edges.get(name) ?? 0) + 1);
			});
		const open = [...edges].filter(([, n]) => n !== 2);
		expect(open.every(([, n]) => n === 1)).toBe(true);
		const rim = new Set(open.flatMap(([name]) => name.split(" ")));
		for (const spot of rim) {
			const [x, , z] = spot.split(",").map((v) => Number(v) / 1e4);
			expect(
				Math.abs(Math.abs(x!) - a) < 2e-4 || Math.abs(Math.abs(z!) - b) < 2e-4,
			).toBe(true);
		}
		// What stands at the one end stands at the other.
		for (const spot of rim) {
			const [x, y, z] = spot.split(",").map(Number) as [number, number, number];
			if (Math.abs(Math.abs(z) / 1e4 - b) < 2e-4)
				expect(rim.has([x, y, -z].map((v) => v || 0).join())).toBe(true);
			else expect(rim.has([-x, y, z].map((v) => v || 0).join())).toBe(true);
		}
	},
);

test("a barrel and a groin are as round as they are to be", () => {
	const round = (span: number, x: number) =>
		Math.sqrt((span / 2) ** 2 - x * x) * (2 / span);
	const barrel = vault(kinds.barrel!, 1);
	const groin = vault(kinds.groin!, 1);
	const each = (mesh: Mesh, of: (x: number, z: number) => number) => {
		for (let i = 0; i < mesh.position.length / 3; i++) {
			const [x, y, z] = at(mesh, i);
			expect(y).toBeCloseTo(of(x, z), 4);
		}
	};
	each(barrel, (x) => 2.5 * (round(5, x) || 0));
	// Where two barrels cross one looks up into the higher of them.
	each(groin, (x, z) => 2 * Math.max(round(4, x) || 0, round(5, z) || 0));
});

test("a ribbed one is as high in the middle and over its sides as was asked", () => {
	for (const name of ["knights", "tall", "flat"]) {
		const values = kinds[name]!;
		const mesh = vault({ ...values, rough: 0 }, 1);
		const [a, b] = [values.size[0] / 2, values.size[1] / 2];
		const top = (x: number, z: number) => Math.max(...over(mesh, x, z));
		expect(top(0, 0)).toBeCloseTo(values.rise, 3);
		expect(top(0, b)).toBeCloseTo(values.sides![0], 3);
		expect(top(a, 0)).toBeCloseTo(values.sides![1], 3);
	}
});

test("two bays meet that have the side between them alike, whatever else they are", () => {
	/** The edge at the end of x (or of z), as places along it and their heights. */
	const edge = (values: Vault, k: 0 | 1) => {
		const mesh = vault(values, 1);
		const spots = new Set<string>();
		for (let i = 0; i < mesh.position.length / 3; i++) {
			if (partOf(mesh, i)) continue;
			const spot = at(mesh, i);
			if (Math.abs(spot[k ? 2 : 0] - values.size[k] / 2) < 1e-5)
				spots.add(key([spot[k ? 0 : 2], spot[1]]));
		}
		return [...spots].toSorted();
	};
	const pointed: Vault = { kind: "groin", size: [4, 4], rise: 2.8 };
	expect(edge(pointed, 0).length).toBe(17);
	expect(edge({ ...pointed, size: [7, 4] }, 0)).toEqual(edge(pointed, 0));
	const ribbed: Vault = {
		kind: "ribbed",
		size: [6, 4],
		rise: 3.3,
		sides: [2, 2.8],
	};
	expect(edge(ribbed, 0)).toEqual(edge(pointed, 0));
	const barrel: Vault = {
		kind: "barrel",
		size: [4, 9],
		rise: 2.8,
		rough: 0.05,
	};
	expect(edge(barrel, 1)).toEqual(edge(pointed, 1));
});

test("at the ends of what is allowed an arch still stands on its springing, and no face of it is turned", () => {
	const wrong: string[] = [];
	const sound = (name: string, mesh: Mesh) => {
		const { normal } = mesh;
		for (const face of facesOf(mesh)) {
			if (partOf(mesh, face[0]) === 0) continue;
			const [p, q, r] = face.map((i): number[] => at(mesh, i));
			const [u, v] = [q!, r!].map((to) => to.map((w, k) => w - p![k]!));
			const out = [
				u![1]! * v![2]! - u![2]! * v![1]!,
				u![2]! * v![0]! - u![0]! * v![2]!,
				u![0]! * v![1]! - u![1]! * v![0]!,
			];
			for (const i of face) {
				const toward = out.reduce((s, w, k) => s + w * normal[i * 3 + k]!, 0);
				if (toward < -1e-3 * Math.hypot(...out)) wrong.push(`${name} turned`);
				if (at(mesh, i)[1] < -1e-6) wrong.push(`${name} ${at(mesh, i)}`);
			}
		}
	};
	for (const rise of [0.1, 0.15, 0.3, 0.45, 0.5, 0.55, 1, 2])
		for (const steps of [3, 14])
			for (const moulding of ["plain", "roll"] as const) {
				const deep = Math.min(1, rise < 0.5 ? 6.4 * rise * rise : 1);
				for (const wide of [0.008, 0.4, 1])
					sound(
						`arch ${rise} ${steps} ${moulding}`,
						arch({ span: 4, rise: rise * 4, wide, deep, moulding, steps }),
					);
				if (moulding === "plain") continue;
				for (const size of [
					[4, 4],
					[2, 8],
					[0.1, 0.1],
				] as const) {
					const values: Vault = {
						kind: "ribbed",
						size,
						rise: rise * Math.hypot(...size),
						steps,
					};
					sound(`vault ${size} ${rise} ${steps}`, vault(values, 1));
				}
			}
	expect([...new Set(wrong)]).toEqual([]);
});

test("a rib's back lies hidden in the web, and so does that of an arch over a side", () => {
	for (const name of ["knights", "tall", "flat"]) {
		const values = kinds[name]!;
		const bay = vault(values, 2);
		const [a, b] = [values.size[0] / 2, values.size[1] / 2];
		const sides = [0, 1].map((k) =>
			arch({
				span: values.size[k]!,
				rise: values.sides![k]!,
				wide: 0.4,
				deep: 0.34,
				moulding: "roll",
			}),
		);
		const seen: string[] = [];
		const whole = (mesh: Mesh) =>
			mesh.uv!.reduce(
				(most, v, k) =>
					k % 2 === 0 && [1, 2].includes(partOf(mesh, k / 2))
						? Math.max(most, v)
						: most,
				0,
			);
		const back = (mesh: Mesh, i: number, x: number, y: number, z: number) => {
			// (Its two edges behind: there the metres round it begin and end.)
			const round = mesh.uv![i * 2]!;
			if (round > 1e-6 && round < whole(mesh) - 1e-5) return;
			if (Math.abs(x) >= a || Math.abs(z) >= b) return;
			const web = Math.min(...over(bay, x, z));
			if (y < web - 1e-3) seen.push(`${name} ${[x, y, z, web]}`);
		};
		for (let i = 0; i < bay.position.length / 3; i++)
			if (partOf(bay, i) === 1) back(bay, i, ...at(bay, i));
		sides.forEach((mesh, k) => {
			for (let i = 0; i < mesh.position.length / 3; i++) {
				const [x, y, z] = at(mesh, i);
				if (k) back(mesh, i, a - Math.abs(z), y, x);
				else back(mesh, i, x, y, b - Math.abs(z));
			}
		});
		expect(seen).toEqual([]);
	}
});

test("its courses are measured in metres, up from where it springs", () => {
	// Round: a quarter turn up to the crown, then on down the other side.
	const { uv, position } = vault(kinds.barrel!, 1);
	for (let i = 0; i < uv!.length / 2; i++) {
		const [x, y] = [position[i * 3]!, position[i * 3 + 1]!];
		expect(uv![i * 2]!).toBeCloseTo(position[i * 3 + 2]!, 5);
		expect(uv![i * 2 + 1]!).toBeCloseTo(2.5 * (Math.PI - Math.atan2(y, x)), 2);
	}
	const { uv: along } = arch({ span: 4, rise: 2, wide: 0.5, deep: 0.3 });
	const far = along!.filter((_, i) => i % 2 === 1);
	expect(Math.min(...far)).toBeCloseTo(0, 5);
	expect(Math.max(...far)).toBeCloseTo(2 * Math.PI, 2);
});

test("the same values and seed make the same vault, and only one out of true hangs on the seed", () => {
	const spots = (name: string, seed: number) =>
		Array.from(vault(kinds[name]!, seed).position);
	expect(spots("tall", 5)).toEqual(spots("tall", 5));
	expect(spots("tall", 5)).not.toEqual(spots("tall", 6));
	expect(spots("knights", 5)).toEqual(spots("knights", 6));
	const [even, uneven] = [0, 0.05].map((rough) =>
		vault({ ...kinds.groin!, rough }, 5),
	) as [Mesh, Mesh];
	const off = even.position.map((v, i) => Math.abs(v - uneven.position[i]!));
	expect(Math.max(...off)).toBeGreaterThan(0.01);
	expect(Math.max(...off)).toBeLessThanOrEqual(0.05);
});

test("more steps make it rounder, for more corners", () => {
	const size = (steps: number) =>
		vault({ ...kinds.knights!, steps }, 1).index.length / 3;
	expect(size(8)).toBeLessThan(2200);
	expect(size(4)).toBeLessThan(size(8) / 1.7);
});

test("a value out of its range is told of by its name, with how far it may go", () => {
	const told = (make: () => void) => {
		try {
			make();
		} catch (error) {
			expect(error).toBeInstanceOf(RangeError);
			return (error as RangeError).message;
		}
	};
	const { knights, barrel, groin } = kinds as Record<string, Vault>;
	const bad = (values: object, seed = 1) =>
		told(() => vault({ ...knights!, ...values }, seed));
	expect(bad({})).toBeUndefined();
	expect(bad({ kind: "fan" })).toBe("kind is barrel, groin or ribbed, not fan");
	expect(bad({ size: [4] })).toBe("size is two numbers, not 4");
	expect(bad({ size: [2, 9] })).toBe(
		"the longer side of size goes from 2 to 8, not 9",
	);
	expect(bad({ rise: NaN })).toStartWith("rise goes");
	expect(bad({ rise: "3" })).toStartWith("rise goes");
	expect(bad({ sides: [3, 9] })).toBe("sides goes from 1.61 to 4.83, not 9");
	expect(bad({ ribs: { wide: 2, deep: 0.2, moulding: "roll" } })).toBe(
		"ribs.wide goes from 0.0076 to 0.95, not 2",
	);
	expect(bad({ ribs: { wide: 0.2, deep: 0.2, moulding: "leaf" } })).toBe(
		"ribs.moulding is plain or roll, not leaf",
	);
	expect(bad({ ribs: null })).toBe(
		"ribs are wide, deep and a moulding, not null",
	);
	// A low one is bent so hard where it springs that no deep rib follows it.
	expect(bad({ rise: 1, sides: [1, 1] })).toBe(
		"ribs.deep goes from 0.0076 to 0.236422, not 0.27",
	);
	expect(bad({ boss: 1 })).toBe("boss goes from 0 to 0.95, not 1");
	expect(bad({ rough: 1 })).toBe("rough goes from 0 to 0.114, not 1");
	expect(bad({ steps: 2.5 })).toBe("steps is a whole number, not 2.5");
	expect(bad({}, 0.5)).toBe("the seed is a whole number, not 0.5");
	// A long barrel is one, and has no ribs to be wrong; a long groin is none.
	expect(told(() => vault({ ...barrel!, size: [5, 90] }, 1))).toBeUndefined();
	expect(
		told(() =>
			vault(
				{
					kind: "barrel",
					size: [0.1, 1000],
					rise: 0.05,
					rough: 0.003,
					steps: 64,
				},
				1,
			),
		),
	).toStartWith("pieces of a rough barrel goes");
	expect(told(() => vault({ ...groin!, size: [5, 90] }, 1))).toStartWith(
		"the longer side",
	);
	const door: Arch = { span: 2, rise: 1, wide: 0.4, deep: 0.3 };
	expect(told(() => arch(door))).toBeUndefined();
	expect(told(() => arch({ ...door, span: 0 }))).toBe(
		"span is a length, not 0",
	);
	expect(told(() => arch({ ...door, wide: 1 }))).toBe(
		"wide goes from 0.004 to 0.5, not 1",
	);
});

test("a vault is made alone, where there is nothing but the language", async () => {
	const alone = await aloneOf<{ vault: typeof vault }>("vault");
	expect(Array.from(alone.vault(kinds.tall!, 7).position)).toEqual(
		Array.from(vault(kinds.tall!, 7).position),
	);
});
