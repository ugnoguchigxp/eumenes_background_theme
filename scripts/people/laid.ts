/** Skin, eyes and cloth as flat pictures, for a file that has to do without ./paint.ts. */
import * as THREE from "three";
import { gazes, zones } from "./head";
import type { Model } from "./model";
import type { paints } from "./paint";
import type { Piece } from "./piece";

/** The picture's upper part is the head's, the rest the body's. */
const headPart = 0.8;
/** The nearer to the middle of the face, the more room; `t` runs from -1 to 1. */
const roomy = (t: number) => (t * 3.2) / (1 + 2.2 * Math.abs(t));

/** Where each corner of the skin and the eyes lies on its picture. */
function layout(model: Model) {
	const out = new Float32Array(model.corners * 2);
	const eyes = new Set(model.parts.eye);
	for (let v = 0; v < model.corners; v++) {
		const u = model.uv[v * 2]!;
		const w = model.uv[v * 2 + 1]!;
		let to: [number, number];
		if (eyes.has(v))
			to = [
				0.5 + Math.max(-0.5, Math.min(0.5, model.gaze[v * 3]! / 6)),
				0.5 - Math.max(-0.5, Math.min(0.5, model.gaze[v * 3 + 1]! / 6)),
			];
		else if (u < 0.5 && w < 0.485) {
			// The face's middle is at .245, .2 of the model's own picture.
			const x = roomy(Math.max(-1, Math.min(1, (u - 0.2475) / 0.25)));
			const y = w - 0.2;
			const down = roomy(y / (y < 0 ? 0.2 : 0.285));
			to = [
				0.5 + x * 0.497,
				headPart * (0.42 + down * (y < 0 ? 0.415 : 0.575)),
			];
		} else to = [u, headPart + 0.005 + w * (1 - headPart - 0.01)];
		out.set(to, v * 2);
	}
	return out;
}

export interface Picture {
	bytes: Uint8Array<ArrayBuffer>;
	mime: string;
}
async function picture(canvas: HTMLCanvasElement, quality: number) {
	const blob = await new Promise<Blob>((done, fail) => {
		canvas.toBlob(
			(it) => (it ? done(it) : fail(new Error("no picture"))),
			"image/webp",
			quality,
		);
	});
	// A browser that cannot write WebP gives a PNG.
	return {
		bytes: new Uint8Array(await blob.arrayBuffer()),
		mime: blob.type,
	} satisfies Picture;
}

/** Paints skin and eyes onto their pictures, in the colours last worn, for the shape that wears them. */
export async function laidOut(
	renderer: THREE.WebGLRenderer,
	model: Model,
	flat: ReturnType<typeof paints>["flat"],
	made: Float32Array,
) {
	const uv = layout(model);
	const drawn = async (
		material: THREE.ShaderMaterial,
		index: Uint16Array,
		size: number,
		under: string,
	) => {
		const g = new THREE.BufferGeometry();
		const list = (array: Float32Array, n: number) =>
			new THREE.BufferAttribute(array, n);
		g.setAttribute("position", list(made, 3));
		g.setAttribute("rest", list(model.at, 3));
		g.setAttribute("zone", list(zones(model), 3));
		g.setAttribute("gaze", list(gazes(model), 3));
		g.setAttribute("uv", list(uv, 2));
		g.setIndex(new THREE.BufferAttribute(index, 1));
		const mesh = new THREE.Mesh(g, material);
		mesh.frustumCulled = false;
		const all = new THREE.Scene().add(mesh);
		const to = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
		const camera = new THREE.Camera();
		const [before, clears] = [renderer.getRenderTarget(), renderer.autoClear];
		const back = renderer.getClearColor(new THREE.Color());
		const alpha = renderer.getClearAlpha();
		renderer.setRenderTarget(to);
		renderer.setClearColor(0, 0);
		renderer.clear();
		renderer.autoClear = false;
		// First moved a little to every side: what lies at an edge has no gap beside it.
		const shift = material.uniforms.shift!.value as THREE.Vector2;
		for (const far of [4, 2, 0])
			for (let k = 0; k < (far ? 8 : 1); k++) {
				const a = (k * Math.PI) / 4;
				shift.set(Math.cos(a), Math.sin(a)).multiplyScalar((far * 2) / size);
				renderer.render(all, camera);
			}
		const dots = new Uint8Array(size * size * 4);
		renderer.readRenderTargetPixels(to, 0, 0, size, size, dots);
		renderer.setRenderTarget(before);
		let bare = 0;
		for (let i = 3; i < dots.length; i += 4) if (!dots[i]) bare++;
		// Nobody goes out in a skin without what is painted on it.
		if (bare > dots.length / 8) throw new Error("the picture stayed empty");
		renderer.setClearColor(back, alpha);
		renderer.autoClear = clears;
		to.dispose();
		g.dispose();
		const canvas = document.createElement("canvas");
		canvas.width = canvas.height = size;
		const on = canvas.getContext("2d")!;
		const image = on.createImageData(size, size);
		for (let y = 0; y < size; y++)
			image.data.set(
				dots.subarray((size - 1 - y) * size * 4, (size - y) * size * 4),
				y * size * 4,
			);
		on.putImageData(image, 0, 0);
		on.globalCompositeOperation = "destination-over";
		on.fillStyle = under;
		on.fillRect(0, 0, size, size);
		return picture(canvas, 0.86);
	};
	const tone = `#${(flat.skin.uniforms.skinTone!.value as THREE.Color).getHexString()}`;
	return {
		uv,
		skin: await drawn(flat.skin, model.parts.skin, 1024, tone),
		eye: await drawn(flat.eye, model.parts.eye, 256, "#e8e4e0"),
	};
}

/** All pieces' pictures on one, and where on it each lies: left, top, width, height, as parts of it. */
export async function gathered(pieces: Piece[]) {
	const arts = [
		...new Map(pieces.map(({ art }) => [art.key, art])).values(),
	].sort((a, b) => b.height - a.height);
	const side = 2048;
	const gap = 4;
	const fits = (part: number) => {
		const at = new Map<string, [number, number, number, number]>();
		let [x, y, row] = [gap, gap, 0];
		for (const { key, width, height } of arts) {
			const [w, h] = [width, height].map((n) =>
				Math.max(4, Math.round(n * part)),
			) as [number, number];
			if (x + w + gap > side) [x, y, row] = [gap, y + row + gap * 2, 0];
			if (x + w + gap > side || y + h + gap > side) return;
			at.set(key, [x, y, w, h]);
			x += w + gap * 2;
			row = Math.max(row, h);
		}
		return { at, high: y + row + gap };
	};
	let part = 1;
	let found = fits(part);
	while (!found) found = fits((part *= 0.92));
	const canvas = document.createElement("canvas");
	canvas.width = side;
	canvas.height = Math.min(side, Math.ceil(found.high / 4) * 4);
	const on = canvas.getContext("2d")!;
	on.imageSmoothingQuality = "high";
	for (const art of arts) {
		const own = document.createElement("canvas");
		own.width = art.width;
		own.height = art.height;
		art.draw(own.getContext("2d")!);
		const [x, y, w, h] = found.at.get(art.key)!;
		// The edge goes on past itself, so that no neighbour shows in it from afar.
		on.drawImage(own, x - gap, y - gap, w + gap * 2, h + gap * 2);
		on.clearRect(x, y, w, h);
		on.drawImage(own, x, y, w, h);
	}
	// A cloth full of leaves or checks hides what is lost of it.
	const fine = await picture(canvas, 0.82);
	const drawn = fine.bytes.length > 1.2e5 ? await picture(canvas, 0.6) : fine;
	// So small that a leaf or a check does not stand for the whole cloth.
	const little = document.createElement("canvas");
	[little.width, little.height] = [canvas.width >> 4, canvas.height >> 4];
	const seen = little.getContext("2d")!;
	seen.imageSmoothingQuality = "high";
	seen.drawImage(canvas, 0, 0, little.width, little.height);
	const dots = seen.getImageData(0, 0, little.width, little.height).data;
	return {
		...drawn,
		/** What colour it has about there: red, green and blue, as light. */
		colour(u: number, v: number) {
			const x = Math.min(little.width - 1, Math.floor(u * little.width));
			const y = Math.min(little.height - 1, Math.floor(v * little.height));
			const at = (y * little.width + x) * 4;
			return [0, 1, 2].map((k) => (dots[at + k]! / 255) ** 2.2);
		},
		place: (key: string) => {
			const [x, y, w, h] = found.at.get(key)!;
			return [
				x / canvas.width,
				y / canvas.height,
				w / canvas.width,
				h / canvas.height,
			] as const;
		},
	};
}
