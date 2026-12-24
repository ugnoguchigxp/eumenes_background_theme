import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Box3, Vector3, type BufferGeometry } from "three";
import { expect, test } from "bun:test";
import { type GardenModel, MOST, specs } from "../scripts/garden/specs";
import { gardenModels } from "../src/parts/garden/models";
import {
	distances,
	readProp,
	Stuff,
	type PropShape,
} from "../src/parts/models/read";

const assets = join(import.meta.dir, "../src/parts/garden/assets");
const names = Object.keys(specs) as GardenModel[];
const boxOf = (shape: BufferGeometry) =>
	new Box3().setFromBufferAttribute(shape.getAttribute("position") as never);
/** How much of it, for all that is seen from one side only, looks into the thing. */
function turnedIn(shape: BufferGeometry) {
	const [at, normal, look] = ["position", "normal", "aLook"].map((name) =>
		shape.getAttribute(name),
	);
	const index = shape.getIndex()!;
	const place = (from: typeof at, k: number) =>
		new Vector3().fromBufferAttribute(from as never, index.getX(k));
	let [all, wrong] = [0, 0];
	for (let k = 0; k < index.count; k += 3) {
		if (Math.floor(look!.getX(index.getX(k))) === Stuff.leaf) continue;
		const [a, b, c] = [0, 1, 2].map((i) => place(at, k + i)) as [
			Vector3,
			Vector3,
			Vector3,
		];
		const face = b.sub(a).cross(c.sub(a));
		all += face.length();
		if ([0, 1, 2].every((i) => place(normal, k + i).dot(face) < 0))
			wrong += face.length();
	}
	return all ? wrong / all : 0;
}
const corners = (shape: BufferGeometry) => shape.getIndex()!.count;
const each = (shapes: PropShape) =>
	distances.map((distance) => [distance, shapes[distance]] as const);

test("every model has its file, no file is without one, and a court is laid with none that is not there", () => {
	expect(readdirSync(assets).sort()).toEqual(
		names.map((name) => `${name}.glb`).sort(),
	);
	expect(gardenModels.filter((name) => !(name in specs))).toEqual([]);
});

test.each(names)(
	"%s is small, whole and as large as it is to be",
	async (name) => {
		const spec: (typeof specs)[GardenModel] & {
			wall?: true;
			loose?: number;
			most?: number;
		} = specs[name];
		const bytes = await Bun.file(join(assets, `${name}.glb`)).arrayBuffer();
		expect(bytes.byteLength).toBeLessThanOrEqual(spec.most ?? MOST);
		const shapes = await readProp(name, bytes);
		const free = spec.loose ?? 0;
		for (const [distance, shape] of each(shapes)) {
			for (const attribute of ["position", "normal", "aPaint", "aLook"])
				expect(
					[...shape.getAttribute(attribute).array].every(Number.isFinite),
				).toBe(true);
			// The garden has no sheet of pictures.
			const look = shape.getAttribute("aLook");
			expect(
				Array.from({ length: look.count }, (_, i) =>
					Math.floor(look.getX(i)),
				).includes(Stuff.picture),
			).toBe(false);
			// No face looks the other way than its corners do: that is how one turns inside out when a shape is made plainer.
			expect(turnedIn(shape)).toBeLessThan(0.02);
			const box = boxOf(shape);
			expect(Math.abs(box.min.y)).toBeLessThanOrEqual(0.03);
			const over = box.getSize(new Vector3()).toArray();
			const [part, least] = distance === "far" ? [0.4, 0.1] : [0.05, 0.05];
			spec.size.forEach((wanted, k) =>
				expect(Math.abs(over[k]! - wanted)).toBeLessThanOrEqual(
					Math.max(least, wanted * part, free),
				),
			);
		}
		const middle = boxOf(shapes.near).getCenter(new Vector3());
		expect(Math.abs(middle.x)).toBeLessThanOrEqual(free || 0.03);
		if (!spec.wall)
			expect(Math.abs(middle.z)).toBeLessThanOrEqual(free || 0.04);
		expect(corners(shapes.mid)).toBeLessThan(corners(shapes.near) * 0.4);
		expect(corners(shapes.far)).toBeLessThan(corners(shapes.mid) * 0.5);
		for (const [, shape] of each(shapes)) shape.dispose();
	},
);
