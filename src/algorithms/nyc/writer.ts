/** Puts faces together to one shape. All that is told of a corner beyond its place is in `extra` (./shape.ts). */
import type { Mesh } from "../mesh";
import { stuffs, type Stuff } from "./kinds";
import type { Plate, Side } from "./law";

/** Where windows are drawn on a flat wall: the glass, which share of a bay's width it takes, and from where to where of a storey. */
export type Windows = {
	glass: Stuff;
	wide: number;
	from: number;
	to: number;
};
/** What a face is seen as: its material, how light it is of its kind, and a number of its own. */
export type Look = { stuff: Stuff; shade?: number; seed?: number };
type Point = readonly [number, number, number];

/** The wall on one side of a plate: `u` runs along it to the right as one stands before it, `out` away from it. */
export type Wall = {
	long: number;
	at: (u: number, y: number, out: number) => Point;
	normal: Point;
	along: Point;
};
export function wallOf({ x0, x1, z0, z1 }: Plate, side: Side): Wall {
	const [cx, cz, nx, nz] = {
		front: [x0, z1, 0, 1],
		right: [x1, z1, 1, 0],
		back: [x1, z0, 0, -1],
		left: [x0, z0, -1, 0],
	}[side] as [number, number, number, number];
	const [ax, az] = [nz, -nx];
	return {
		long: side === "front" || side === "back" ? x1 - x0 : z1 - z0,
		at: (u, y, out) => [cx + ax * u + nx * out, y, cz + az * u + nz * out],
		normal: [nx, 0, nz],
		along: [ax, 0, az],
	};
}
const minus = ([x, y, z]: Point): Point => [-x, -y, -z];
const UP: Point = [0, 1, 0];
const DOWN: Point = [0, -1, 0];

export class Writer {
	private position: number[] = [];
	private normal: number[] = [];
	private uv: number[] = [];
	private look: number[] = [];
	private window: number[] = [];
	private index: number[] = [];
	/** How far a place at a height lies open to the sky, 0 to 1. */
	open: (y: number) => number = () => 1;
	/** Above it all is as open as at it. */
	clear = Infinity;
	/** Where what follows is put: its middle, and quarter turns to the left. */
	private x = 0;
	private z = 0;
	private cos = 1;
	private sin = 0;
	moved(x: number, z: number, quarter: number) {
		this.x = x;
		this.z = z;
		const turn = ((quarter % 4) + 4) % 4;
		this.cos = [1, 0, -1, 0][turn]!;
		this.sin = [0, 1, 0, -1][turn]!;
	}

	/** A flat face through its corners, going round to the left as seen from where it is seen; `uv` at the first and the third of four. */
	face(
		corners: readonly Point[],
		normal: Point,
		{ stuff, shade = 1, seed = 0 }: Look,
		uv: readonly (readonly [number, number])[] = [],
		windows?: Windows,
	) {
		const first = this.position.length / 3;
		const { cos, sin } = this;
		corners.forEach(([x, y, z], i) => {
			this.position.push(
				x * cos + z * sin + this.x,
				y,
				z * cos - x * sin + this.z,
			);
			this.normal.push(
				normal[0] * cos + normal[2] * sin,
				normal[1],
				normal[2] * cos - normal[0] * sin,
			);
			this.uv.push(...(uv[i] ?? [0, 0]));
			this.look.push(stuffs.indexOf(stuff), shade, seed, this.open(y));
			if (windows)
				this.window.push(
					stuffs.indexOf(windows.glass),
					windows.wide,
					windows.from,
					windows.to,
				);
			else this.window.push(0, 0, 0, 0);
		});
		for (let i = 2; i < corners.length; i++)
			this.index.push(first, first + i - 1, first + i);
	}
	/** Whether something upright goes past where the sky is all open: light between two corners goes evenly from the one to the other. */
	private parts(y0: number, y1: number) {
		return y0 < this.clear - 0.05 && y1 > this.clear + 0.05;
	}
	/** Upright, on a wall. */
	sheet(
		wall: Wall,
		[u0, u1]: readonly [number, number],
		[y0, y1]: readonly [number, number],
		out: number,
		look: Look,
		[a0, a1, b0, b1]: readonly [number, number, number, number] = [
			u0,
			u1,
			y0,
			y1,
		],
		windows?: Windows,
	) {
		if (u1 - u0 < 1e-4 || y1 - y0 < 1e-4) return;
		if (this.parts(y0, y1)) {
			const b = b0 + ((b1 - b0) * (this.clear - y0)) / (y1 - y0);
			const [low, high] = [
				[a0, a1, b0, b],
				[a0, a1, b, b1],
			] as const;
			this.sheet(wall, [u0, u1], [y0, this.clear], out, look, low, windows);
			this.sheet(wall, [u0, u1], [this.clear, y1], out, look, high, windows);
			return;
		}
		this.face(
			[
				wall.at(u0, y0, out),
				wall.at(u1, y0, out),
				wall.at(u1, y1, out),
				wall.at(u0, y1, out),
			],
			wall.normal,
			look,
			[
				[a0, b0],
				[a1, b0],
				[a1, b1],
				[a0, b1],
			],
			windows,
		);
	}
	/** A bar on a wall, from `from` to `to` away from it; `hide` names what of it is not to be seen. Its back never is. */
	bar(
		wall: Wall,
		[u0, u1]: readonly [number, number],
		[y0, y1]: readonly [number, number],
		[from, to]: readonly [number, number],
		look: Look,
		hide = "",
	) {
		if (u1 - u0 < 1e-4 || y1 - y0 < 1e-4) return;
		if (this.parts(y0, y1)) {
			this.bar(wall, [u0, u1], [y0, this.clear], [from, to], look, `${hide}t`);
			this.bar(wall, [u0, u1], [this.clear, y1], [from, to], look, `${hide}b`);
			return;
		}
		const { at, along } = wall;
		this.sheet(wall, [u0, u1], [y0, y1], to, look);
		const quad = (a: Point, b: Point, c: Point, d: Point, n: Point) =>
			this.face([a, b, c, d], n, look);
		if (!hide.includes("l"))
			quad(
				at(u0, y0, from),
				at(u0, y0, to),
				at(u0, y1, to),
				at(u0, y1, from),
				minus(along),
			);
		if (!hide.includes("r"))
			quad(
				at(u1, y0, to),
				at(u1, y0, from),
				at(u1, y1, from),
				at(u1, y1, to),
				along,
			);
		if (!hide.includes("t"))
			quad(
				at(u0, y1, to),
				at(u1, y1, to),
				at(u1, y1, from),
				at(u0, y1, from),
				UP,
			);
		if (!hide.includes("b"))
			quad(
				at(u0, y0, from),
				at(u1, y0, from),
				at(u1, y0, to),
				at(u0, y0, to),
				DOWN,
			);
	}
	/** Level, facing up. */
	floor({ x0, x1, z0, z1 }: Plate, y: number, look: Look) {
		if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4) return;
		this.face(
			[
				[x0, y, z1],
				[x1, y, z1],
				[x1, y, z0],
				[x0, y, z0],
			],
			UP,
			look,
			[
				[x0, z1],
				[x1, z1],
				[x1, z0],
				[x0, z0],
			],
		);
	}
	/** Stands on something: its underside is left out, unless it hangs. */
	box(
		plate: Plate,
		[y0, y1]: readonly [number, number],
		look: Look,
		hangs = false,
	) {
		for (const side of ["front", "right", "back", "left"] as const) {
			const wall = wallOf(plate, side);
			this.sheet(wall, [0, wall.long], [y0, y1], 0, look);
		}
		this.floor(plate, y1, look);
		if (hangs) {
			const { x0, x1, z0, z1 } = plate;
			this.face(
				[
					[x0, y0, z0],
					[x1, y0, z0],
					[x1, y0, z1],
					[x0, y0, z1],
				],
				DOWN,
				look,
			);
		}
	}
	/** Round, narrowing from one radius to the other, closed at the top if that is not a point. */
	round(
		[x, z]: readonly [number, number],
		[y0, y1]: readonly [number, number],
		[r0, r1]: readonly [number, number],
		look: Look,
		parts = 14,
	) {
		const at = (i: number, r: number, y: number): Point => {
			const turn = ((i % parts) / parts) * Math.PI * 2;
			return [x + Math.sin(turn) * r, y, z + Math.cos(turn) * r];
		};
		const lean = (r0 - r1) / (y1 - y0);
		const k = 1 / Math.hypot(1, lean);
		for (let i = 0; i < parts; i++) {
			const turn = ((i + 0.5) / parts) * Math.PI * 2;
			const normal: Point = [Math.sin(turn) * k, lean * k, Math.cos(turn) * k];
			const [a, b] = [at(i, r0, y0), at(i + 1, r0, y0)];
			if (r1 < 1e-3) this.face([a, b, [x, y1, z]], normal, look);
			else this.face([a, b, at(i + 1, r1, y1), at(i, r1, y1)], normal, look);
		}
		if (r1 >= 1e-3)
			this.face(
				Array.from({ length: parts }, (_, i) => at(i, r1, y1)),
				UP,
				look,
			);
	}

	mesh(): Mesh {
		return {
			position: Float32Array.from(this.position),
			normal: Float32Array.from(this.normal),
			index: Uint32Array.from(this.index),
			uv: Float32Array.from(this.uv),
			extra: {
				look: { size: 4, data: Float32Array.from(this.look) },
				window: { size: 4, data: Float32Array.from(this.window) },
			},
		};
	}
}
