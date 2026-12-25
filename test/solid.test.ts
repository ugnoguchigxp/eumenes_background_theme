import { join } from "node:path";
import { expect, test } from "bun:test";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
	InstancedMesh,
	Matrix4,
	Mesh as Drawn,
	Triangle,
	Vector3,
} from "three";
import { faultsOfShape } from "../scripts/models/check";
import {
	bent,
	block,
	boxed,
	cornered,
	curve,
	line,
	meshOf,
	oval,
	plate,
	post,
	rounds,
	sided,
	solid,
	spun,
	swept,
	walled,
	type Mesh,
	type Solid,
	type V,
} from "../src/algorithms/solid";
import { cross, dot, length, sub } from "../src/algorithms/vector";
import { mug } from "../src/things/mug";

const made = (fill: (out: Solid) => void) => {
	const out = solid();
	fill(out);
	return meshOf(out);
};
const at = ({ position }: Mesh, i: number): V => [
	position[i * 3]!,
	position[i * 3 + 1]!,
	position[i * 3 + 2]!,
];
/** What a shape holds, in cubic metres: right only if it is closed, and looks outwards all over. */
function held(mesh: Mesh) {
	let sum = 0;
	for (let i = 0; i < mesh.index.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => at(mesh, mesh.index[i + k]!));
		sum += dot(a!, cross(b!, c!)) / 6;
	}
	return sum;
}
const range = ({ position }: Mesh, k: number) => {
	const own = position.filter((_, i) => i % 3 === k);
	return [Math.min(...own), Math.max(...own)];
};
/** A ring of so many corners is a little less than a circle. */
const share = (sides: number) =>
	(Math.sin((Math.PI * 2) / sides) * sides) / (Math.PI * 2);

test("each piece is closed, looks outwards, and holds as much as it should", () => {
	const pieces: Record<string, [Mesh, number]> = {
		block: [made((out) => block(out, [1, 0, 2], [0, 0.5, 0], 0)), 1],
		// (Three quarters of a square: its outline goes in again.)
		bent: [
			made((out) =>
				boxed(
					out,
					sided([
						[0, 0],
						[0, 2],
						[1, 2],
						[1, 1],
						[2, 1],
						[2, 0],
					]),
					rounds([
						[0, 0],
						[0, 0.5],
					]),
					{ bays: true },
				),
			),
			1.5,
		],
		turned: [
			made((out) =>
				spun(
					out,
					rounds([
						[0, 0],
						[0.5, 0],
						[0.5, 2],
						[0, 2],
					]),
					48,
				),
			),
			Math.PI * 0.5 * share(48),
		],
		post: [
			made((out) =>
				post(out, [0, 0, 0], [0, 3, 4], [0.2, 0.2], { sides: 24, bevel: 0 }),
			),
			Math.PI * 0.01 * 5 * share(24),
		],
		rod: [
			made((out) =>
				swept(
					out,
					line([
						[0, 0, 0],
						[2, 0, 0],
					]),
					[0.4, 0.2],
					{ sides: 24 },
				),
			),
			Math.PI * 0.2 * 0.1 * 2 * share(24),
		],
		board: [
			made((out) =>
				boxed(
					out,
					cornered(2, 1, 0),
					rounds([
						[0, 0],
						[0, 0.1],
					]),
				),
			),
			0.2,
		],
		oval: [
			made((out) =>
				boxed(
					out,
					oval(2, 1, 64),
					rounds([
						[0, 0],
						[0, 0.1],
					]),
				),
			),
			Math.PI * 0.5 * 0.1 * share(64),
		],
	};
	// An L, along each of the axes, gone round either way.
	const bay = [
		[0, 0],
		[2, 0],
		[2, 1],
		[1, 1],
		[1, 2],
		[0, 2],
	] as const;
	for (const axis of ["x", "y", "z"] as const)
		for (const outline of [bay, bay.toReversed()])
			pieces[`${axis}${outline === bay}`] = [
				made((out) => plate(out, outline, axis, [-0.1, 0.1])),
				0.6,
			];
	for (const [name, [mesh, wanted]] of Object.entries(pieces)) {
		expect([name, faultsOfShape(mesh)]).toEqual([name, []]);
		expect([name, Math.abs(held(mesh) / wanted - 1) < 2e-3]).toEqual([
			name,
			true,
		]);
	}
});

test("a block's edges are taken off, and a side that nobody sees is not there", () => {
	const whole = made((out) => block(out, [0, 0, 0], [1, 1, 1], 0.1));
	// (Twelve edges, whose corners are counted once.)
	expect(held(whole)).toBeCloseTo(
		1 - 12 * 0.005 * 0.8 - 8 * (0.001 - 0.001 / 6),
		5,
	);
	const open = made((out) => block(out, [0, 0, 0], [1, 1, 1], 0.1, ["+y"]));
	expect(range(open, 1)).toEqual([0, 1]);
	for (let i = 0; i < open.position.length / 3; i++)
		expect(open.normal[i * 3 + 1]!).toBeLessThan(1e-6);
	expect(open.index.length).toBeLessThan(whole.index.length);
});

test("a section is as round at its corners as is asked, and sharp where nothing is", () => {
	const rows = rounds(
		[
			[0, 0],
			[1, 0, 0.2],
			[1, 1],
			[0, 1],
		],
		4,
	);
	expect(
		rows.filter(([, , x, y]) => x === 1 && Math.abs(y) < 1e-9).length,
	).toBe(2);
	for (const [x, y] of rows)
		if (x > 0.8001 && y < 0.1999)
			expect(Math.hypot(x - 0.8, y - 0.2)).toBeCloseTo(0.2, 6);
	expect(rows.filter(([x, y]) => x === 1 && y === 1).length).toBe(2);
});

test("an outline of any places is drawn in evenly, whichever way round it is told", () => {
	const places = [
		[1, -1],
		[1, 1],
		[-1, 1],
		[-1, -1],
	] as const;
	for (const all of [places, places.toReversed()]) {
		const corners = sided(all)(0.25);
		// (Each corner is there twice: it is an edge, and each side looks its own way.)
		expect(corners).toHaveLength(8);
		for (const { at, look } of corners) {
			expect(at.map(Math.abs)).toEqual([0.75, 0.75]);
			expect(Math.hypot(...look)).toBeCloseTo(1, 9);
			expect(look[0] * at[0] + look[1] * at[1]).toBeCloseTo(0.75, 9);
		}
	}
	const round = sided(
		Array.from({ length: 24 }, (_, i) => {
			const turn = (i / 24) * 2 * Math.PI;
			return [Math.cos(turn), Math.sin(turn)] as const;
		}),
	)(0.1);
	expect(round).toHaveLength(24);
	for (const { at } of round) expect(Math.hypot(...at)).toBeCloseTo(0.9, 2);
});

test("a section round an outline is left open where that is asked", () => {
	const outline = cornered(2, 1, 0);
	const rows = rounds([
		[0, 0],
		[0, 0.1],
	]);
	const up = (open?: "below" | "both") => {
		const { position, index } = made((out) =>
			boxed(out, outline, rows, open && { open }),
		);
		const at = (i: number) => position[index[i]! * 3 + 1]!;
		const level = Array.from({ length: index.length / 3 }, (_, i) =>
			[0, 1, 2].map((k) => at(i * 3 + k)),
		).filter(([a, b, c]) => a === b && b === c);
		return [0, 0.1].map((high) =>
			level.some(([a]) => Math.abs(a! - high) < 1e-6),
		);
	};
	expect(up()).toEqual([true, true]);
	expect(up("below")).toEqual([false, true]);
	expect(up("both")).toEqual([false, false]);
});

test("a wall is as thick as is asked all along, and its edge is half round", () => {
	const middle = curve(
		[
			[0, 0.01],
			[0.5, 0.01],
			[0.9, 0.4],
			[1, 1],
		],
		20,
	);
	const rows = walled(middle, 0.02, 6);
	const own = rows.length;
	for (const [i, [x, y]] of middle.entries()) {
		const [a, b] = [rows[i]!, rows[own - 1 - i]!];
		if (x) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(0.02, 9);
		else expect([a[0], b[0]]).toEqual([0, 0]);
		expect((a[1] + b[1]) / 2).toBeCloseTo(y, 9);
	}
	const [x, y] = middle.at(-1)!;
	for (const [a, b] of rows.slice(middle.length, own - middle.length))
		expect(Math.hypot(a - x, b - y)).toBeCloseTo(0.01, 9);
	expect(Math.max(...rows.map(([, up]) => up))).toBeGreaterThan(1.009);
});

test("a line goes through its places, and is gone along at an even pace", () => {
	const places: V[] = [
		[0, 0, 0],
		[1, 1, 0],
		[3, 0, 1],
		[4, 2, 0],
	];
	const way = line(places);
	for (const place of places) {
		const near = Math.min(
			...Array.from({ length: 4001 }, (_, i) =>
				length(sub(way(i / 4000), place)),
			),
		);
		expect(near).toBeLessThan(2e-3);
	}
	const steps = Array.from({ length: 50 }, (_, i) =>
		length(sub(way((i + 1) / 50), way(i / 50))),
	);
	expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.05);
	// What swells along a straight line does so whether or not its steps are to be even: there is no bend to be close to.
	for (const even of [0, 1]) {
		const rod = made((out) =>
			swept(
				out,
				line([
					[0, 0, 0],
					[1, 0, 0],
				]),
				[(t) => 0.1 + 0.2 * Math.sin(Math.PI * t), 0.1],
				{ even },
			),
		);
		expect(range(rod, 1)[1]).toBeCloseTo(0.15, 5);
	}
});

test("a pipe has a hole in it, and what is moved still looks outwards", () => {
	const pipe = made((out) =>
		swept(
			out,
			line([
				[0, 0, 0],
				[0, 1, 0],
			]),
			[0.2, 0.2],
			{
				up: [1, 0, 0],
				sides: 24,
				open: { wall: 0.02, deep: 0.5 },
			},
		),
	);
	expect(faultsOfShape(pipe)).toEqual([]);
	expect(held(pipe)).toBeCloseTo(
		Math.PI * (0.01 - 0.0064 * 0.5) * share(24),
		4,
	);
	const leant = made((out) => {
		block(out, [0, 0, 0], [1, 1, 1], 0.05);
		const first = out.position.length / 3;
		block(out, [2, 0, 0], [3, 1, 1], 0.05);
		bent(out, ([x, y, z]) => [x + y, y, z], first);
	});
	expect(faultsOfShape(leant)).toEqual([]);
	expect(range(leant, 0)[1]).toBeCloseTo(3.95, 5);
	expect(held(leant)).toBeCloseTo(
		held(made((out) => block(out, [0, 0, 0], [1, 1, 1], 0.05))) * 2,
		5,
	);
});

test("what comes to nothing, or is no number, is told of", () => {
	for (const slip of [
		() => meshOf(solid()),
		() => made((out) => block(out, [0, 0, 0], [1, 0, 1])),
		() => made((out) => block(out, [0, 0, 0], [1, 1, 0.1], 0.06)),
		() =>
			made((out) =>
				spun(out, [
					[-1, 0, 1, 0],
					[1, 1, 1, 0],
				]),
			),
		() => made((out) => post(out, [0, 0, 0], [0, 0, 0], [1, 1])),
		() =>
			made((out) =>
				plate(
					out,
					[
						[0, 0],
						[1, 1],
					],
					"x",
					[0, 1],
				),
			),
		() =>
			made((out) =>
				swept(
					out,
					line([
						[0, 0, 0],
						[0, 1, 0],
					]),
					[0.02, 0.02],
					{
						open: { wall: 0.01, deep: 0.5 },
					},
				),
			),
		() =>
			line([
				[0, 0, 0],
				[0, 0, 0],
			]),
		() =>
			line([
				[0, 0, 0],
				[Number.NaN, 0, 0],
			]),
		() => cornered(1, 1, 0.6),
		() =>
			walled(
				curve(
					[
						[0, 0],
						[1, 1],
					],
					4,
				),
				0,
			),
	])
		expect(slip).toThrow(RangeError);
});

test("the mug is to a millimetre the one that was made in Blender", async () => {
	const file = Bun.file(
		join(import.meta.dirname, "../src/parts/household/assets/D17_mug.glb"),
	);
	const { scene } = await new GLTFLoader()
		.setMeshoptDecoder(MeshoptDecoder)
		.parseAsync(await file.arrayBuffer(), "");
	scene.updateMatrixWorld(true);
	const faces: Triangle[] = [];
	scene.traverse((node) => {
		if (!(node instanceof Drawn)) return;
		const { position } = node.geometry.attributes;
		const index = node.geometry.getIndex();
		// (It is a quarter, put there four times.)
		const many = node instanceof InstancedMesh ? node.count : 1;
		for (let n = 0; n < many; n++) {
			const to = new Matrix4();
			if (node instanceof InstancedMesh) node.getMatrixAt(n, to);
			to.premultiply(node.matrixWorld);
			const place = (i: number) =>
				new Vector3()
					.fromBufferAttribute(position, index.getX(i))
					.applyMatrix4(to);
			for (let i = 0; i < index.count; i += 3)
				faces.push(new Triangle(place(i), place(i + 1), place(i + 2)));
		}
	});
	const [from, near] = [new Vector3(), new Vector3()];
	let most = 0;
	for (const { shape } of mug().parts)
		for (let i = 0; i < shape.position.length; i += 3) {
			from.fromArray(shape.position, i);
			let least = Infinity;
			for (const face of faces)
				least = Math.min(
					least,
					face.closestPointToPoint(from, near).distanceTo(from),
				);
			most = Math.max(most, least);
		}
	expect(most).toBeLessThan(0.001);
});
