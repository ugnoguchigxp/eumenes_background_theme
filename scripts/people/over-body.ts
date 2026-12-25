/**
 * What is laid over somebody who is dressed: how far they and their clothes reach every way as they
 * stand with their arms let down, which bones hold cloth there, and the way back from that stance to the
 * one in which all pieces are kept (./piece.ts).
 */
import { Vector3 } from "three";
import { type Bind, type Builder, lerp, smooth } from "./extras-mesh";
import type { Made } from "./person";
import type { Art, Held, Piece } from "./piece";
import { hanging } from "./pose";
import { bent, hems, moved, type Rig } from "./rig";
import { clamp } from "./wear-body";
import { back } from "./wear-hang";
import { hemHolder } from "./wear-mesh";

const TURNS = 72;
const RISES = 20;
const HIGH = 0.02;
const deg = Math.PI / 180;

/** The farthest something reaches, by the way round and by height; over the shoulders by how steeply up. */
class Reach {
	private readonly up = new Float32Array(TURNS * RISES);
	private readonly down = new Float32Array(TURNS * 90);
	constructor(
		private readonly middle: number,
		private readonly depth: number,
	) {}
	take(x: number, y: number, z: number) {
		const [dz, dy] = [z - this.depth, y - this.middle];
		const flat = Math.hypot(x, dz);
		const turn =
			(Math.round((Math.atan2(x, dz) / deg / 360) * TURNS) + TURNS) % TURNS;
		if (dy > 0) {
			const rise = Math.min(
				RISES - 1,
				Math.floor((Math.atan2(dy, flat) / (Math.PI / 2)) * RISES),
			);
			const k = rise * TURNS + turn;
			this.up[k] = Math.max(this.up[k]!, Math.hypot(flat, dy));
		}
		const row = Math.floor(y / HIGH);
		if (row < 0 || row >= 90 || dy > HIGH) return;
		const k = row * TURNS + turn;
		this.down[k] = Math.max(this.down[k]!, flat);
	}
	private most(map: Float32Array, row: number, round: number) {
		const at = (((round / 360) * TURNS) % TURNS) + TURNS;
		let far = 0;
		for (let j = Math.floor(row); j <= Math.ceil(row); j++)
			for (let i = Math.floor(at) - 1; i <= Math.ceil(at) + 1; i++)
				far = Math.max(far, map[j * TURNS + (i % TURNS)] ?? 0);
		return far;
	}
	/** Metres from the middle of the chest, so many degrees up from level. */
	over(rise: number, round: number) {
		return this.most(
			this.up,
			clamp((rise / 90) * RISES - 0.5, 0, RISES - 1),
			round,
		);
	}
	/** The same just there, for what is thin and lies close. */
	close(rise: number, round: number) {
		const row = clamp((rise / 90) * RISES - 0.5, 0, RISES - 1);
		const at = (((round / 360) * TURNS) % TURNS) + TURNS;
		let [sum, all] = [0, 0];
		for (const [j, up] of [
			[Math.floor(row), 1 - (row % 1)],
			[Math.ceil(row), row % 1],
		] as const)
			for (const [i, aside] of [
				[Math.floor(at), 1 - (at % 1)],
				[Math.ceil(at), at % 1],
			] as const) {
				const far = this.up[j * TURNS + (i % TURNS)]!;
				const much = far ? up * aside + 1e-6 : 0;
				sum += far * much;
				all += much;
			}
		return all ? sum / all : this.over(rise, round);
	}
	/** Metres from the upright axis at a height. */
	out(y: number, round: number) {
		return this.most(this.down, y / HIGH - 0.5, round);
	}
}

/** Cloth that hangs about bare legs or trousers goes with neither: with the hem's bones, before them or behind. */
function hangers(rig: Rig, middle: number) {
	const bone = (name: string) => rig.names.indexOf(name);
	const hem = hems.map(({ hem }) => [
		bone(`hem_${hem}`),
		bone(`hem_${hem}_low`),
	]);
	const low = rig.names.map((name) =>
		name.endsWith("_leg") ? 0 : /_(knee|foot|toe_base)$/.test(name) ? 1 : -1,
	);
	return (own: number, z: number) =>
		low[own]! < 0 ? own : hem[z > middle ? 0 : 1]![low[own]!]!;
}

/** Metres: how high a slab is, and how much further than the nearest one others count. */
const [SLAB, AROUND] = [0.02, 0.035];

export type Over = ReturnType<typeof overBody>;
export function overBody(rig: Rig, made: Made, worn: Piece[]) {
	const bones = moved(rig, made.joints, hanging(rig, made.joints));
	const joint = (name: string) => {
		const j = rig.names.indexOf(name);
		return new Vector3().fromArray(made.joints, j * 3).applyMatrix4(bones[j]!);
	};
	const limbs = new Set(
		rig.names.flatMap((name, j) =>
			/_(arm|elbow|hand|forearm)/.test(name) ? [j] : [],
		),
	);
	const heads = new Set(
		rig.names.flatMap((name, j) => (/^head|eye$/.test(name) ? [j] : [])),
	);
	const share = ({ of, hold }: Held, v: number, own: Set<number>) => {
		let sum = 0;
		for (let k = 0; k < 4; k++)
			if (own.has(of[v * 4 + k]!)) sum += hold[v * 4 + k]!;
		return sum / 255;
	};
	const neck = joint("neck");
	const shoulder = joint("left_arm");
	/** The middle of the chest, level with the armpits. */
	const middle = shoulder.y - 0.13;
	const depth = lerp(neck.z, joint("spine_3").z, 0.5) + 0.005;
	const whole = new Reach(middle, depth);
	const trunk = new Reach(middle, depth);
	/** Places of the skin and of the clothes with what holds them, for cloth over them to be held alike. */
	const spots: number[] = [];
	/** All of the body and its clothes but the arms. */
	const points: number[] = [];
	const holders: { arm: number; held: Bind }[] = [];
	const hang = hangers(rig, joint("left_leg").z);
	const thighs = worn.findLast(({ short }) => short !== undefined)?.short
		? hemHolder(rig, made.joints)
		: undefined;
	const below = new Set(
		rig.names.flatMap((name, j) =>
			/^hem_|_(leg|knee|foot|toe_base)$/.test(name) ? [j] : [],
		),
	);
	for (const piece of [made, ...worn]) {
		const skin = piece === made;
		const at = bent(piece.at, piece, bones);
		const arm = Float32Array.from({ length: at.length / 3 }, (_, v) =>
			share(piece, v, limbs),
		);
		const kept = (v: number) => {
			const y = at[v * 3 + 1]!;
			// Neither the head nor the neck: what is laid on begins round them.
			return (
				y < neck.y + 0.06 &&
				(y < neck.y ||
					Math.hypot(at[v * 3]!, at[v * 3 + 2]! - neck.z) > 0.062) &&
				share(piece, v, heads) < 0.3
			);
		};
		const take = (x: number, y: number, z: number, held: number) => {
			whole.take(x, y, z);
			if (held >= 0.3) return;
			trunk.take(x, y, z);
			points.push(x, y, z);
		};
		for (let v = 0; v < at.length / 3; v++) {
			if (!kept(v)) continue;
			take(at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!, arm[v]!);
			if (v % 3) continue;
			spots.push(at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!);
			holders.push({
				arm: arm[v]!,
				held: [0, 1, 2, 3].map((k) => [
					hang(piece.of[v * 4 + k]!, at[v * 3 + 2]!),
					piece.hold[v * 4 + k]! / 255,
				]),
			});
		}
		if (!skin) {
			// Between the corners of cloth, where they are far apart.
			const { index } = piece as Piece;
			for (let i = 0; i < index.length; i += 3) {
				const three = [index[i]!, index[i + 1]!, index[i + 2]!];
				if (!three.every(kept)) continue;
				const [x, y, z] = [0, 1, 2].map(
					(k) => three.reduce((sum, v) => sum + at[v * 3 + k]!, 0) / 3,
				) as [number, number, number];
				take(x, y, z, Math.max(...three.map((v) => arm[v]!)));
			}
		}
	}
	/** Which of them lie in each slab of so many metres, for only those near a place to be looked at. */
	const slabs = Map.groupBy(holders.keys(), (i) =>
		Math.floor(spots[i * 3 + 1]! / SLAB),
	);
	/** What holds cloth at a place: as what lies next to it, of which so much at most may go with an arm. */
	const bind = ({ x, y, z }: Vector3, arms = 1): Bind => {
		const near: [i: number, far: number][] = [];
		let least = 9;
		const look = (slab: number) => {
			for (const i of slabs.get(slab) ?? []) {
				if (holders[i]!.arm > arms) continue;
				const far =
					(spots[i * 3]! - x) ** 2 +
					(spots[i * 3 + 1]! - y) ** 2 +
					(spots[i * 3 + 2]! - z) ** 2;
				near.push([i, far]);
				if (far < least) least = far;
			}
		};
		const own = Math.floor(y / SLAB);
		look(own);
		// Outwards, as long as a slab may hold one that counts.
		for (let by = 1; (by - 1) * SLAB < Math.sqrt(least) + AROUND; by++) {
			look(own - by);
			look(own + by);
		}
		const most = (Math.sqrt(least) + AROUND) ** 2;
		const held = new Map<number, number>();
		for (const [i, far] of near) {
			if (far > most) continue;
			const share = 1 / (far + 1e-4) - 1 / (most + 1e-4);
			for (const [bone, much] of holders[i]!.held)
				if (much) held.set(bone, (held.get(bone) ?? 0) + much * share);
		}
		return [...held];
	};
	/** What holds what is tied round the waist: over what ends over the knees it goes with the thighs, just as that does. */
	const lap = (p: Vector3): Bind => {
		const held = bind(p, 0);
		if (!thighs) return held;
		const [t, goes] = thighs([p.x, p.y, p.z], "short");
		const above = held.filter(([bone]) => !below.has(bone));
		const all = above.reduce((sum, [, much]) => sum + much, 0) || 1;
		return [
			...above.map(([bone, much]): Bind[number] => {
				return [bone, (much / all) * (1 - t)];
			}),
			...goes,
		];
	};
	/** What is stiff goes as a whole with so much of these bones. */
	const rigid = (held: [name: string, much: number][]) => {
		const own = held.map(([name, much]): Bind[number] => [
			rig.names.indexOf(name),
			much,
		]);
		return (): Bind => own;
	};
	/** All that was built in the hanging stance, taken back to the one pieces are kept in. */
	const piece = (
		mesh: Builder,
		name: string,
		art: Art,
		thin = false,
	): Piece => {
		const it = mesh.piece(name, art);
		const was = it.at.slice();
		const far = Float32Array.from(it.at, (n, k) => n + it.normal[k]! * 0.001);
		for (let v = 0; v < it.at.length / 3; v++) back(it, it, bones, was, v);
		const tip = { at: it.at.slice() };
		for (let v = 0; v < it.at.length / 3; v++) back(tip, it, bones, far, v);
		for (let v = 0; v < it.at.length; v += 3) {
			const n = [0, 1, 2].map((k) => tip.at[v + k]! - it.at[v + k]!) as [
				number,
				number,
				number,
			];
			const long = Math.hypot(...n) || 1;
			for (let k = 0; k < 3; k++) it.normal[v + k] = n[k]! / long;
		}
		return { ...it, thin };
	};
	return {
		piece,
		bind,
		lap,
		rigid,
		points,
		whole,
		trunk,
		joint,
		neck,
		shoulder,
		middle,
		depth,
	};
}

/** A place from the upright axis of the chest. */
export const away = (over: Over, round: number, far: number, y: number) =>
	new Vector3(
		Math.sin(round * deg) * far,
		y,
		over.depth + Math.cos(round * deg) * far,
	);

export interface Drape {
	/** How far round from the front it is open, by how far down it is: 0 at the neck, 1 at the armpits, more below. */
	edge: (down: number) => number;
	/** The height it ends at, by the way round. */
	low: (round: number) => number;
	/** Metres off what it lies on. */
	off: number;
	/** How much wider it gets for each metre below the armpits. */
	flare: number;
	/** How deep its folds are at the hem, and how many. */
	folds: [deep: number, many: number];
	/** The most of an arm's movement that it takes part in. */
	arms: number;
	/** Whether it falls outside the arms, or behind them. */
	outside: boolean;
	columns: number;
	rows: number;
}
/** Cloth laid round the neck and over the shoulders, that falls from there: its places, row by row. */
export function draped(over: Over, how: Drape) {
	const { whole, trunk, middle } = over;
	const rises = [57, 51, 45, 38, 31, 24, 16, 8];
	const rounds: number[][] = [];
	const far: number[][] = [];
	/** No nearer than this, however it is eased. */
	const least: number[][] = [];
	const across = Array.from(
		{ length: how.columns + 1 },
		(_, i) => i / how.columns,
	);
	const row = (down: number) => {
		const edge = how.edge(down);
		return across.map((t) => edge + (360 - 2 * edge) * t);
	};
	rises.forEach((rise, j) => {
		const own = row(j / rises.length);
		rounds.push(own);
		far.push(own.map((round) => whole.over(rise, round) + how.off));
		least.push(far.at(-1)!.map((r) => r - 0.004));
	});
	const heights = (j: number, round: number) =>
		lerp(
			middle,
			Math.min(middle, how.low(round)),
			(j / (how.rows - 1)) ** 1.15,
		);
	for (let j = 0; j < how.rows; j++) {
		const own = row(1 + (2.2 * j) / (how.rows - 1));
		rounds.push(own);
		const before = far.at(-1)!;
		const on = own.map((round) => {
			const y = heights(j, round);
			const map = how.outside || y > middle - 0.02 ? whole : trunk;
			return map.out(y, round) + how.off;
		});
		least.push(on.map((r) => r - 0.003));
		far.push(
			own.map((round, i) => {
				const y = heights(j, round);
				// It hangs from where it was widest, and does not follow the body in again.
				const last = j ? rounds.at(-2)![i]! : round;
				const kept =
					Math.abs(last - round) < 3
						? before[i]! - (how.outside ? 0.012 : 0.02)
						: 0;
				return (
					Math.max(on[i]!, kept) +
					(j ? how.flare * (heights(j - 1, round) - y) : 0)
				);
			}),
		);
	}
	for (let pass = 0; pass < 5; pass++)
		for (const [j, own] of far.map((it) => [...it]).entries())
			for (let i = 0; i < own.length; i++) {
				const near = [
					own[i - 1],
					own[i + 1],
					far[j - 1]?.[i],
					far[j + 1]?.[i],
				].filter((n) => n !== undefined);
				const mean =
					(own[i]! * 2 + near.reduce((s, n) => s + n, 0)) / (2 + near.length);
				far[j]![i] = Math.max(mean, least[j]![i]!);
			}
	const [deep, many] = how.folds;
	return far.map((own, j) =>
		own.map((r, i) => {
			const round = rounds[j]![i]!;
			if (j < rises.length) {
				const rise = rises[j]! * deg;
				return away(
					over,
					round,
					r * Math.cos(rise),
					middle + r * Math.sin(rise),
				);
			}
			const y = heights(j - rises.length, round);
			const fall = smooth(0.02, 0.5, middle - y);
			const fold =
				deep *
				fall *
				(1 + Math.sin(((i / how.columns) * 2 - 1) * Math.PI * many));
			return away(over, round, r + fold, y);
		}),
	);
}
