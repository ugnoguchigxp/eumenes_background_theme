import {
	BufferAttribute,
	BufferGeometry,
	Mesh,
	ShaderMaterial,
	Vector2,
	type IUniform,
} from "three";
import { smooth } from "../../parts/vector";
import {
	type Grid,
	landAt,
	offPath,
	shoreAt,
	stone,
	stonePlace,
	stoneTop,
	WATER,
	woodsAt,
} from "./land";
import { cragFragment, cragVertex } from "../../parts/crags/glsl";
import { groundVertex } from "../open-hills";
import { farFragment, groundFragment, weathered } from "./shaders";

/** Places of the ground: where, which way it looks there, and what the shader is told of it. */
function sheet(many: number) {
	const position = new Float32Array(many * 3);
	const normal = new Float32Array(many * 3);
	const info = new Float32Array(many * 3);
	return {
		position,
		/** `wide`: metres over which its slope is measured. */
		put(k: number, x: number, y: number, z: number, wide: number) {
			position.set([x, y, z], k * 3);
			const dx = landAt(x + wide, z) - landAt(x - wide, z);
			const dz = landAt(x, z + wide) - landAt(x, z - wide);
			const long = Math.hypot(dx, 2 * wide, dz);
			normal.set([-dx / long, (2 * wide) / long, -dz / long], k * 3);
			const { dry } = shoreAt(x, z);
			info.set([offPath(x, z), dry, woodsAt(x, z, dry)], k * 3);
		},
		geometry(index: number[]) {
			const geometry = new BufferGeometry();
			geometry.setAttribute("position", new BufferAttribute(position, 3));
			geometry.setAttribute("normal", new BufferAttribute(normal, 3));
			geometry.setAttribute("aInfo", new BufferAttribute(info, 3));
			geometry.setIndex(index);
			geometry.computeBoundingSphere();
			return geometry;
		},
	};
}
/** The ground round the stone, on the grid that one's feet are told of. */
function nearShape({ xs, zs, high }: Grid) {
	const wide = xs.length;
	const out = sheet(high.length);
	const index: number[] = [];
	zs.forEach((z, j) =>
		xs.forEach((x, i) => {
			const k = j * wide + i;
			const step = Math.max(
				(xs[i + 1] ?? x) - (xs[i - 1] ?? x),
				(zs[j + 1] ?? z) - (zs[j - 1] ?? z),
			);
			out.put(k, x, high[k]!, z, step / 2);
			if (!i || !j) return;
			const [a, b, c] = [k - wide - 1, k - wide, k - 1];
			index.push(a, c, b, b, c, k);
		}),
	);
	return out.geometry(index);
}
/** The land beyond it, in rings: as finely as the eye tells it apart all the way out. */
function farShape() {
	const around = 720;
	const from = 54;
	const rings = 72;
	const out = sheet((around + 1) * rings);
	const index: number[] = [];
	for (let r = 0; r < rings; r++) {
		const off = from * 1.05 ** r;
		for (let a = 0; a <= around; a++) {
			const angle = (a / around) * 2 * Math.PI;
			const [x, z] = [Math.cos(angle) * off, Math.sin(angle) * off];
			// (It dips under the ground near by.)
			const under = 1 - smooth(58, 62, Math.max(Math.abs(x), Math.abs(z)));
			const k = r * (around + 1) + a;
			out.put(k, x, landAt(x, z) - 0.5 * under, z, off * 0.02);
			if (!r || !a) continue;
			const [b, c, d] = [k - around - 2, k - around - 1, k - 1];
			index.push(b, c, d, c, k, d);
		}
	}
	return out.geometry(index);
}
/** The washing stone: its top as it is stood on, and its side down into the ground. */
function stoneShape() {
	const around = 72;
	/** How far out each ring of corners lies, and how far below the top's own rim. */
	const rings: readonly (readonly [off: number, down: number])[] = [
		...[0.2, 0.4, 0.6, 0.76, 0.86, 0.92, 0.96, 0.985, 1].map(
			(off) => [off, 0] as const,
		),
		...[
			[1.012, 0.022],
			[1.022, 0.055],
			[1.035, 0.12],
			[1.05, 0.34],
		].map(([off, down]) => [off!, down!] as const),
	];
	const [cx, cz] = stone.at;
	const position = [cx, stoneTop(cx, cz, 0), cz];
	const index: number[] = [];
	rings.forEach(([off, down], r) => {
		for (let a = 0; a < around; a++) {
			const angle = (a / around) * 2 * Math.PI;
			const [x, z] = stonePlace(off, angle);
			// (Broken, not cut: its side goes in and out a little.)
			const rough = down ? 0.012 * Math.sin(angle * 11 + r * 1.7) : 0;
			position.push(x + rough, stoneTop(x, z, Math.min(1, off)) - down, z);
			const k = 1 + r * around + a;
			const next = 1 + r * around + ((a + 1) % around);
			if (!r) index.push(0, next, k);
			else index.push(k, k - around, next, next, k - around, next - around);
		}
	});
	const geometry = new BufferGeometry();
	const corners = position.length / 3;
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(position), 3),
	);
	geometry.setAttribute(
		"aRock",
		new BufferAttribute(
			new Float32Array(corners * 4).map(
				(_, i) => [position[(i >> 2) * 3 + 1]! - WATER, 0.9, 5, 1][i & 3]!,
			),
			4,
		),
	);
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

/** The ground, the hills and the washing stone. */
export function createGround(uniforms: Record<string, IUniform>, grid: Grid) {
	const own = { ...uniforms, uMeadow: { value: new Vector2() } };
	const near = new ShaderMaterial({
		uniforms: own,
		vertexShader: groundVertex,
		fragmentShader: groundFragment,
	});
	const far = new ShaderMaterial({
		uniforms: own,
		vertexShader: groundVertex,
		fragmentShader: farFragment,
		polygonOffset: true,
		polygonOffsetFactor: 2,
		polygonOffsetUnits: 8,
	});
	const rock = new ShaderMaterial({
		uniforms: own,
		vertexShader: cragVertex,
		fragmentShader: cragFragment("granite", 0.8, weathered(0.1)),
	});
	const meshes = [
		new Mesh(nearShape(grid), near),
		new Mesh(farShape(), far),
		new Mesh(stoneShape(), rock),
	] as const;
	// After what stands on it: it takes the longest to draw, and only what is not hidden is drawn.
	meshes[0].renderOrder = 2;
	meshes[1].renderOrder = 3;
	return {
		meshes,
		stone: meshes[2],
		/** Where the grass is counted from. */
		meadow: own.uMeadow.value,
		dispose() {
			for (const { geometry, material } of meshes) {
				geometry.dispose();
				material.dispose();
			}
		},
	};
}
