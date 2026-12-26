/**
 * Builds the goat that draws the wagon of the god of thunder (./goats/asked.ts) and puts it where the stage reads it
 * (src/props/goats): its skin, its bones, a picture of its coat, and what it is harnessed with. How it leaps along is
 * reckoned there, as it is drawn.
 *   bun scripts/stage-props/goats.ts
 * It reads verification-reports/animals/animals.bin: scripts/animals/README.md says how that is made.
 */
import { join } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import {
	EXTMeshoptCompression,
	EXTTextureWebP,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { meshopt, prune } from "@gltf-transform/functions";
import { validateBytes } from "gltf-validator";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { makeAnimal } from "../animals/animal";
import { readAnimalBank } from "../animals/model";
import { paintAnimalTexture } from "../animals/paint";
import { facing } from "../animals/piece";
import {
	BONE_COUNT,
	BONE_INDEX,
	BONE_NAMES,
	BONE_PARENTS,
} from "../animals/rig";
import { DEFAULT_ANIMALS_BIN } from "../animals/studio";
import { asked } from "./goats/asked";
import { shaped } from "./goats/body";
import { harnessed } from "./goats/harness";
import { bearded, browed, faced, horned } from "./goats/head";
import { type P3, Shape } from "./goats/shape";

const root = join(import.meta.dir, "../..");
const to = join(root, "src/props/goats/assets/goats.glb");
/** Bytes that the file may have at the most. */
const MOST = 100_000;
/** So many triangles are left of its skin, and pixels of its coat along an edge. */
const [SKIN, COAT] = [2700, 512];
/** Where its straps are tied to the wagon, from its own middle: to the left, up and on. */
const TIES: P3 = [0.27, 0.47, -0.74];

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const bank = readAnimalBank(
	new Uint8Array(await Bun.file(join(root, DEFAULT_ANIMALS_BIN)).arrayBuffer()),
);
const animal = makeAnimal(bank, asked, { applyPose: false });
const family = bank.families[animal.family];
const body = shaped(animal, family);

/** Fewer triangles: none of its folds is lost that would be missed. */
function fewer(index: Uint32Array, many: number, off: number) {
	const n = body.at.length / 3;
	const looks = new Float32Array(n * 5);
	for (let v = 0; v < n; v++) {
		looks.set(body.uv.subarray(v * 2, v * 2 + 2), v * 5);
		looks.set(body.normal.subarray(v * 3, v * 3 + 3), v * 5 + 2);
	}
	const [left] = MeshoptSimplifier.simplifyWithAttributes(
		index,
		body.at,
		3,
		looks,
		5,
		[1.5, 1.5, 0.5, 0.5, 0.5],
		null,
		many * 3,
		off,
		["LockBorder", "Regularize"],
	);
	return left;
}
const left = fewer(body.skin, SKIN, 0.012);
const skin = { ...body, index: left };
const [trim, gold, hair] = [new Shape(), new Shape(), new Shape()];
/** Where the picture of its coat is pale and even: what hangs from its chin is of that. */
const PALE = [0.2, 0.86] as const;

// What it has besides those of the animal, by what each hangs on.
const more = {
	beard1: "jaw",
	beard2: "beard1",
	bell: "neck1",
	cart: "",
	withers: "chest",
};
const names = [
	...BONE_NAMES.slice(0, BONE_COUNT),
	...(Object.keys(more) as (keyof typeof more)[]),
];
const boneOf = (name: (typeof names)[number]) => names.indexOf(name);
horned(trim, body);
browed(hair, body);
faced(trim, body, skin);
const beard = bearded(hair, body, [boneOf("beard1"), boneOf("beard2")]);
const { bell, withers } = harnessed(
	trim,
	gold,
	body,
	skin,
	{ bell: boneOf("bell"), cart: boneOf("cart") },
	TIES,
);
const own = {
	beard1: beard.upper,
	beard2: beard.lower,
	bell,
	cart: [0, 0, 0],
	withers,
} satisfies Record<keyof typeof more, P3>;
const placeOf = (name: string): P3 => {
	if (Object.hasOwn(own, name)) return own[name as keyof typeof own];
	const i = names.indexOf(name as never) * 3;
	return [body.heads[i]!, body.heads[i + 1]!, body.heads[i + 2]!];
};
/** Its skin with the locks that hang from its breast, its legs and its tail: each of the colour of its coat where it grows. */
function withLocks() {
	const all = {
		at: [...body.at],
		normal: [...body.normal],
		uv: [...body.uv],
		of: [...body.of],
		hold: Array.from(body.hold, (it) => it / 255),
		shade: [...body.shade],
		index: [] as number[],
	};
	const rough = [...new Set(left)];
	for (const piece of animal.pieces.filter(
		({ name }) => name === "feathering",
	)) {
		const at = new Float32Array(piece.at);
		body.bent(at, piece.of, piece.hold);
		const first = all.at.length / 3;
		all.index.push(...Array.from(piece.index, (i) => first + i));
		all.normal.push(...facing(at, piece.index));
		all.at.push(...at);
		all.of.push(...piece.of);
		all.hold.push(...Array.from(piece.hold, (it) => it / 255));
		for (let v = 0; v < at.length; v += 3) {
			const far = (i: number) =>
				Math.hypot(...[0, 1, 2].map((j) => body.at[i * 3 + j]! - at[v + j]!));
			const near = rough.reduce((a, b) => (far(b) < far(a) ? b : a));
			all.shade.push(body.shade[near]!);
			all.uv.push(body.uv[near * 2]!, body.uv[near * 2 + 1]!);
		}
	}
	const first = all.at.length / 3;
	all.index.push(...hair.index.map((i) => first + i));
	all.at.push(...hair.at);
	all.normal.push(
		...facing(new Float32Array(hair.at), new Uint32Array(hair.index)),
	);
	all.of.push(...hair.of);
	all.hold.push(...hair.hold);
	for (let v = 0; v < hair.at.length; v += 3) {
		all.shade.push(hair.colour[v]!);
		all.uv.push(...PALE);
	}
	return all;
}
const locks = withLocks();

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("goat");
const joints = names.map((name) => doc.createNode(name));
for (const [i, name] of names.entries()) {
	const over =
		i < BONE_COUNT
			? BONE_PARENTS[i]!
			: names.indexOf(more[name as keyof typeof more] as never);
	const at = placeOf(name);
	const from = over < 0 ? ([0, 0, 0] as const) : placeOf(names[over]!);
	joints[i]!.setTranslation([
		at[0] - from[0],
		at[1] - from[1],
		at[2] - from[2],
	]);
	if (over < 0) scene.addChild(joints[i]!);
	else joints[over]!.addChild(joints[i]!);
}
const accessor = (
	type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4",
	data: Float32Array | Uint8Array | Uint16Array,
	normalized = false,
) =>
	doc
		.createAccessor()
		.setType(type)
		.setArray(data as never)
		.setNormalized(normalized)
		.setBuffer(buffer);
const bound = new Float32Array(names.length * 16);
for (const [i, name] of names.entries()) {
	const [x, y, z] = placeOf(name);
	bound.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1], i * 16);
}
const rig = doc
	.createSkin("goat")
	.setInverseBindMatrices(accessor("MAT4", bound));
for (const it of joints) rig.addJoint(it);

type Corners = {
	at: ArrayLike<number>;
	normal: ArrayLike<number>;
	colour: ArrayLike<number>;
	of: ArrayLike<number>;
	/** Of 1. */
	hold: ArrayLike<number>;
	uv?: ArrayLike<number>;
	index: Uint32Array;
};
/** Two bones at the most hold a corner, but where three lie close: all of it is 255. */
function heldBy(of: number[], hold: number[]) {
	const all = hold
		.map((much, i) => [of[i]!, much] as const)
		.filter(([, much]) => much > 0.06)
		.toSorted((a, b) => b[1] - a[1])
		.slice(0, 3);
	const sum = all.reduce((a, [, much]) => a + much, 0);
	let left = 255;
	const parts = all.map(([bone, much], i) => {
		const it = i === all.length - 1 ? left : Math.round((much / sum) * 63) * 4;
		left -= it;
		return [bone, it] as const;
	});
	return [0, 1, 2, 3].map((i) => parts[i] ?? ([0, 0] as const));
}
function primitive(
	{ at, normal, colour, of, hold, uv, index }: Corners,
	material: ReturnType<Document["createMaterial"]>,
) {
	const [to, many] = MeshoptEncoder.reorderMesh(index, true, true);
	const [places, sides] = [
		new Float32Array(many * 3),
		new Float32Array(many * 3),
	];
	const [colours, bones, holds] = [3, 4, 4].map(
		(n) => new Uint8Array(many * n),
	) as [Uint8Array, Uint8Array, Uint8Array];
	const pictures = new Float32Array(many * 2);
	for (const [v, i] of to.entries()) {
		if (i >= many) continue;
		for (let j = 0; j < 3; j++) {
			places[i * 3 + j] = at[v * 3 + j]!;
			sides[i * 3 + j] = normal[v * 3 + j]!;
			const it = colour[v * 3 + j]!;
			// (As a file has them: in the light's own measure.)
			const lit = it <= 0.04045 ? it / 12.92 : ((it + 0.055) / 1.055) ** 2.4;
			colours[i * 3 + j] = Math.round(255 * lit);
		}
		const four = [0, 1, 2, 3].map((k) => v * 4 + k);
		for (const [k, [bone, much]] of heldBy(
			four.map((k) => of[k]!),
			four.map((k) => hold[k]!),
		).entries()) {
			bones[i * 4 + k] = bone;
			holds[i * 4 + k] = much;
		}
		if (uv) pictures.set([uv[v * 2]!, uv[v * 2 + 1]!], i * 2);
	}
	const it = doc
		.createPrimitive()
		.setMaterial(material)
		.setAttribute("POSITION", accessor("VEC3", places))
		.setAttribute("NORMAL", accessor("VEC3", sides))
		.setAttribute("COLOR_0", accessor("VEC3", colours, true))
		.setAttribute("JOINTS_0", accessor("VEC4", bones))
		.setAttribute("WEIGHTS_0", accessor("VEC4", holds, true))
		.setIndices(accessor("SCALAR", new Uint16Array(index)));
	if (uv) it.setAttribute("TEXCOORD_0", accessor("VEC2", pictures));
	return it;
}

const long =
	animal.rest.tail[BONE_INDEX.head * 3 + 2]! - animal.rest.head[3 + 2]!;
const pixels = paintAnimalTexture(
	family,
	animal.settled,
	long / animal.shoulderHeight,
	COAT,
);
const picture = await sharp(new Uint8Array(pixels.buffer), {
	raw: { width: COAT, height: COAT, channels: 4 },
})
	.removeAlpha()
	.webp({ quality: 66 })
	.toBuffer();
const coat = doc
	.createMaterial("coat")
	.setMetallicFactor(0)
	.setBaseColorTexture(
		doc.createTexture("coat").setImage(picture).setMimeType("image/webp"),
	);
doc.createExtension(EXTTextureWebP).setRequired(true);
const index = new Uint32Array([...left, ...body.eye, ...locks.index]);
const mesh = doc
	.createMesh("goat")
	.addPrimitive(
		primitive(
			{ ...locks, colour: locks.shade.flatMap((it) => [it, it, it]), index },
			coat,
		),
	);
for (const [name, shape, metal] of [
	["trim", trim, 0],
	["gold", gold, 1],
] as const) {
	const index = new Uint32Array(shape.index);
	mesh.addPrimitive(
		primitive(
			{ ...shape, normal: facing(new Float32Array(shape.at), index), index },
			doc.createMaterial(name).setMetallicFactor(metal),
		),
	);
}
scene.addChild(doc.createNode("body").setMesh(mesh).setSkin(rig));

await doc.transform(
	prune({ keepAttributes: true, keepLeaves: true }),
	meshopt({
		encoder: MeshoptEncoder,
		level: "high",
		quantizePosition: 12,
		quantizeTexcoord: 10,
	}),
);
const io = new NodeIO()
	.registerExtensions([
		EXTMeshoptCompression,
		EXTTextureWebP,
		KHRMeshQuantization,
	])
	.registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const bytes = await io.writeBinary(doc);
const { issues } = await validateBytes(bytes);
const faults = issues.messages.filter(({ severity }) => severity === 0);
for (const { code, pointer } of faults) console.error(`${code} at ${pointer}`);
console.log(
	`goats: ${bytes.length} bytes (${picture.length} of them its coat), ${index.length / 3} + ${trim.index.length / 3} + ${gold.index.length / 3} triangles; its withers at ${withers.map((it) => it.toFixed(3)).join(", ")}`,
);
if (faults.length || bytes.length > MOST) process.exit(1);
await Bun.write(to, bytes);
