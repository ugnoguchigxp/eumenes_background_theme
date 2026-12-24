import {
	BufferGeometry,
	DoubleSide,
	Float32BufferAttribute,
	Mesh,
	OrthographicCamera,
	Scene,
	ShaderMaterial,
	WebGLRenderTarget,
	type Material,
} from "three";
import type { Skin } from "./skin";
import type { SkinName } from "./skins";
import {
	geometryOf,
	onPicture,
	render,
	renderer,
	skin,
	vertexAt,
	webp,
	type Sent,
} from "./stage";

/** Lets the colours run over the edges of what is painted, `times` picture elements far: so no seam shows. */
function bled(data: Uint8Array, side: number, times: number) {
	const beside = (i: number) => {
		const x = i % side;
		return [
			x > 0 ? i - 1 : -1,
			x < side - 1 ? i + 1 : -1,
			i - side,
			i + side < side * side ? i + side : -1,
		].filter((j) => j >= 0);
	};
	let edge: number[] = [];
	for (let i = 0; i < side * side; i++)
		if (data[i * 4 + 3] && beside(i).some((j) => !data[j * 4 + 3]))
			edge.push(i);
	for (let pass = 0; pass < times; pass++) {
		const next: number[] = [];
		for (const i of edge)
			for (const j of beside(i))
				if (!data[j * 4 + 3]) {
					data.copyWithin(j * 4, i * 4, i * 4 + 4);
					next.push(j);
				}
		edge = next;
	}
	for (let i = 3; i < data.length; i += 4) data[i] = 255;
	return data;
}

type Four<T> = [colour: T, normal: T, made: T, glow: T];
/** What is drawn of a skin, `side` wide, at the places the corners of `geometry` have on the picture; `there`: where there is any of them, and how much the skin leaves of it. With `colourOnly` the others are empty. */
function painted(
	geometry: BufferGeometry,
	side: number,
	name: SkinName,
	colourOnly = false,
) {
	const target = new WebGLRenderTarget(side, side, { depthBuffer: false });
	const thing = new Mesh<BufferGeometry, Material>(geometry);
	thing.frustumCulled = false;
	const scene = new Scene();
	scene.add(thing);
	const camera = new OrthographicCamera();
	const drawn = (material: Material) => {
		thing.material = material;
		renderer.setClearColor(0, 0);
		renderer.setRenderTarget(target);
		renderer.clear();
		render(scene, camera);
		const out = new Uint8Array(side * side * 4);
		renderer.readRenderTargetPixels(target, 0, 0, side, side, out);
		renderer.setRenderTarget(null);
		return out;
	};
	const flat = { side: DoubleSide, depthTest: false } as const;
	const covered = new ShaderMaterial({
		...flat,
		vertexShader: `void main() { gl_Position = ${onPicture}; }`,
		fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
	});
	const own = skin(name);
	const pattern = new ShaderMaterial({
		...flat,
		uniforms: { ...own.uniforms, uOut: { value: 0 } },
		vertexShader: vertexAt(own, onPicture),
		fragmentShader: /* glsl */ `
${own.head}
uniform int uOut;
void main() {
	Skin skin = skinned();
	vec3 right = dFdx(vWorld);
	vec3 n = normalize(vPlain);
	vec3 t = normalize(right - n * dot(n, right));
	vec3 b = cross(n, t);
	// (A picture's second number grows downward, and "up" on it is the other way.)
	vec3 leaning = vec3(dot(skin.normal, t), -dot(skin.normal, b), dot(skin.normal, n));
	gl_FragColor = vec4(
		uOut == 0 ? skin.colour
		: uOut == 1 ? leaning * 0.5 + 0.5
		: uOut == 2 ? vec3(skin.open, skin.rough, skin.metal)
		: uOut == 3 ? skin.glow
		: vec3(skin.there), 1.0);
}`,
	});
	try {
		const none = new Uint8Array();
		const all = colourOnly ? none : drawn(covered);
		const [colour, normal, made, glow, there] = [0, 1, 2, 3, 4].map((out) => {
			if (colourOnly && out) return none;
			pattern.uniforms.uOut!.value = out;
			return drawn(pattern);
		}) as [...Four<Uint8Array>, Uint8Array];
		return { all, pictures: [colour, normal, made, glow] as const, there };
	} finally {
		target.dispose();
		covered.dispose();
		pattern.dispose();
	}
}

const shining = (glow: Uint8Array) => glow.some((v, i) => i % 4 < 3 && v > 2);
/**
 * The pictures as files. `mask`: how much of it is there, `soft` if it is by degrees and not all or nothing.
 * (A quality of 1 loses nothing: what is cut out goes through one more hand, ./standard.ts.)
 */
async function files(
	[colour, normal, made, glow]: Readonly<Four<Uint8Array>>,
	side: number,
	mask: Uint8Array | undefined,
	soft: boolean,
) {
	const file = (data: Uint8Array, quality: number) => {
		const canvas = new OffscreenCanvas(side, side);
		canvas
			.getContext("2d")!
			.putImageData(
				new ImageData(new Uint8ClampedArray(data), side, side),
				0,
				0,
			);
		return webp(canvas, quality);
	};
	const [seen, leaning, rest, lamp, there] = await Promise.all([
		file(colour, mask ? 1 : 0.85),
		file(normal, 0.92),
		file(made, 0.85),
		shining(glow) ? file(glow, 0.85) : undefined,
		mask && file(mask, 1),
	]);
	return {
		colour: seen,
		normal: leaning,
		made: rest,
		glow: lamp,
		mask: there,
		soft,
	};
}

/**
 * Paints the thing's pattern onto pictures `side` wide, at the places its corners have there: its colour,
 * the way it faces, how open, rough and metal it is, what it gives off (if it does), and where it is cut
 * out (if it is).
 */
export async function bake(shape: Sent, side: number, name: SkinName) {
	const geometry = geometryOf(shape);
	const { all, pictures } = painted(geometry, side, name);
	geometry.dispose();
	const [colour] = pictures;
	/** Where the pattern left out what the shape has there: between a fence's bars, round a sticker. */
	const holes = new Uint8Array(side * side * 4).fill(255);
	let [many, open] = [0, 0];
	for (let i = 0; i < all.length; i += 4) {
		if (!all[i + 3]) continue;
		many++;
		if (colour[i + 3]) continue;
		open++;
		holes.fill(0, i, i + 3);
	}
	if (open === many) throw new Error(`nothing of ${name} is seen`);
	const cut = open > many * 0.001;
	// (Drawn small, what is cut out runs together with what is not: it has to be of the same colour, far in.)
	const run = pictures.map((data) =>
		bled(data, side, cut ? side / 16 : 6),
	) as Four<Uint8Array>;
	return files(run, side, cut ? holes : undefined, false);
}

/** A flat piece `metres` wide, whose picture is all of `geometry`. */
function flatPiece(
	metres: number,
	{ corner, lies }: NonNullable<Skin["flat"]>,
) {
	const geometry = new BufferGeometry();
	const at = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1],
	] as const;
	const list = (name: string, of: readonly (readonly number[])[]) =>
		geometry.setAttribute(
			name,
			new Float32BufferAttribute(of.flat(), of[0]!.length),
		);
	list("uv", at);
	list(
		"position",
		at.map(([x, y]) =>
			lies ? [x * metres, 0, -y * metres] : [x * metres, y * metres, 0],
		),
	);
	list(
		"normal",
		at.map(() => (lies ? [0, 1, 0] : [0, 0, 1])),
	);
	const own = at.map(([x, y]) => corner?.(x * metres, y * metres) ?? {});
	for (const name of Object.keys(own[0]!))
		list(
			name,
			own.map((known) => known[name]!),
		);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	return geometry;
}

/**
 * The first `side` by `side` of a picture that is wider, its edges run over into what follows on the other
 * side: laid side by side it has no seam. What is mixed keeps its strength: how far it is from the mean is
 * brought back up by as much as the mixing took, but not beyond what there was.
 */
function joined(from: Uint8Array, wide: number, side: number) {
	const over = wide - side;
	const mean = [0, 0, 0];
	const least = [255, 255, 255];
	const most = [0, 0, 0];
	for (let i = 0; i < from.length; i += 4)
		for (let k = 0; k < 3; k++) {
			const v = from[i + k]!;
			mean[k]! += v;
			least[k] = Math.min(least[k]!, v);
			most[k] = Math.max(most[k]!, v);
		}
	for (let k = 0; k < 3; k++) mean[k]! /= wide * wide;
	const out = new Uint8ClampedArray(side * side * 4).fill(255);
	for (let y = 0; y < side; y++)
		for (let x = 0; x < side; x++) {
			const i = (y * wide + x) * 4;
			const to = (y * side + x) * 4;
			if (x >= over && y >= over) {
				out.set(from.subarray(i, i + 3), to);
				continue;
			}
			const [u, v] = [Math.min(1, x / over), Math.min(1, y / over)];
			const places = [
				[u * v, i],
				[(1 - u) * v, i + side * 4],
				[u * (1 - v), i + side * wide * 4],
				[(1 - u) * (1 - v), i + side * (wide + 1) * 4],
			] as const;
			const strong = 1 / Math.hypot(...places.map(([share]) => share));
			for (let k = 0; k < 3; k++) {
				let sum = 0;
				for (const [share, at] of places)
					if (share) sum += share * (from[at + k]! - mean[k]!);
				const own = mean[k]! + strong * sum;
				out[to + k] = Math.min(most[k]!, Math.max(least[k]!, own));
			}
		}
	return new Uint8Array(out.buffer);
}

/** Metres: a piece so wide has all that a skin has, here pale and there dark, about as often as it is anywhere. */
const BROAD = 20;
/** By how much a skin's colours are on the mean paler over a broad piece than over one `metres` wide, both drawn as fine. */
function paler(
	name: SkinName,
	metres: number,
	flat: NonNullable<Skin["flat"]>,
) {
	const [broad, own] = [BROAD, metres].map((wide) => {
		const side = Math.round((wide * 640) / BROAD);
		const geometry = flatPiece(wide, flat);
		const { pictures } = painted(geometry, side, name, true);
		geometry.dispose();
		const sum = [0, 0, 0];
		pictures[0].forEach((v, i) => {
			if (i % 4 < 3) sum[i % 4]! += v;
		});
		return sum.map((v) => v / side ** 2);
	}) as [number[], number[]];
	return broad.map((v, k) => v / Math.max(own[k]!, 1));
}

/**
 * Pictures `side` wide of a flat piece of the skin, `metres` wide, that fit on to themselves on every side:
 * so a thing is as fine as it is wide, however wide it is. Their mean colour is that of the skin all over.
 */
export async function tile(name: SkinName, metres: number, side: number) {
	const { flat = {} } = skin(name);
	const wide = flat.fits ? side : (side * 5) / 4;
	const across = (metres * wide) / side;
	const geometry = flatPiece(across, flat);
	const { pictures, there } = painted(geometry, wide, name);
	geometry.dispose();
	if (!flat.fits) {
		const by = paler(name, across, flat);
		const [colour] = pictures;
		for (let i = 0; i < colour.length; i++)
			if (i % 4 < 3) colour[i] = Math.min(255, colour[i]! * by[i % 4]!);
	}
	const own = (data: Uint8Array) =>
		wide === side ? data : joined(data, wide, side);
	const torn = there.some((v) => v < 255);
	return files(
		pictures.map(own) as Four<Uint8Array>,
		side,
		torn ? own(there) : undefined,
		torn,
	);
}
export type Baked = Awaited<ReturnType<typeof bake>>;
