/** A dressed person as one glTF file: shape, bones, pictures, and what they can do. */
import {
	type Accessor,
	Document,
	type Material,
	WebIO,
} from "@gltf-transform/core";
import {
	EXTTextureWebP,
	KHRMaterialsUnlit,
	KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { dedup, prune, quantize, resample } from "@gltf-transform/functions";
import { Quaternion, Vector3 } from "three";
import type { Dressed } from "./dress";
import { ink, type Lit, shaded, shell, toneOf } from "./drawn";
import { lined, softened } from "./head";
import type { gathered, laidOut, Picture } from "./laid";
import type { Model } from "./model";
import { blinking, type Motion } from "./motion";
import type { Made } from "./person";
import { moved, type Rig } from "./rig";

interface Parts {
	model: Model;
	rig: Rig;
	dressed: Dressed;
	/** The same person with shut eyes. */
	closed: Made;
	motions: Motion[];
	laid: Awaited<ReturnType<typeof laidOut>>;
	cloth: Awaited<ReturnType<typeof gathered>> | undefined;
	/** What shade makes of the skin. */
	tone: readonly number[];
	/** For a scene with lamps of its own: no shade kept in the colours, and no line. */
	plain: boolean;
}
interface Sheet {
	at: number[];
	normal: number[];
	uv: number[];
	of: number[];
	hold: number[];
	index: number[];
	/** How thick the line is, at each corner. */
	line: number[];
	/** How far each corner goes when the eyes shut. */
	shut?: number[];
	colour?: number[];
}
const sheet = (): Sheet => ({
	at: [],
	normal: [],
	uv: [],
	of: [],
	hold: [],
	index: [],
	line: [],
});

/** Only the corners that some triangle has, in the order in which they are first met. */
function skinned(
	{ model, rig, dressed, closed, laid }: Parts,
	index: ArrayLike<number>,
	normals: Float32Array,
) {
	const { made } = dressed;
	const line = lined(model);
	const out: Sheet = { ...sheet(), shut: [] };
	const known = new Map<number, number>();
	for (let i = 0; i < index.length; i++) {
		const v = index[i]!;
		let to = known.get(v);
		if (to === undefined) {
			to = known.size;
			known.set(v, to);
			for (let k = 0; k < 3; k++) {
				out.at.push(dressed.skin[v * 3 + k]!);
				out.normal.push(normals[v * 3 + k]!);
				out.shut!.push(
					v < model.head ? closed.at[v * 3 + k]! - made.at[v * 3 + k]! : 0,
				);
			}
			out.uv.push(laid.uv[v * 2]!, laid.uv[v * 2 + 1]!);
			out.line.push(line[v]!);
			for (let k = 0; k < 4; k++) {
				out.of.push(rig.of[v * 4 + k]!);
				out.hold.push(rig.hold[v * 4 + k]!);
			}
		}
		out.index.push(to);
	}
	return out;
}
function clothed(
	{ dressed, cloth }: Parts,
	thin: boolean,
	translucent = false,
) {
	const out = sheet();
	for (const piece of dressed.pieces) {
		if (translucent) {
			if (!piece.translucent) continue;
		} else if (piece.translucent || !!piece.thin !== thin) continue;
		const first = out.at.length / 3;
		const [x, y, w, h] = cloth!.place(piece.art.key);
		for (const n of piece.at) out.at.push(n);
		for (const n of piece.normal) out.normal.push(n);
		for (const n of piece.of) out.of.push(n);
		for (const n of piece.hold) out.hold.push(n);
		for (let v = 0; v < piece.at.length / 3; v++)
			out.line.push(piece.line?.[v] ?? 1);
		for (let v = 0; v < piece.uv.length / 2; v++)
			out.uv.push(x + piece.uv[v * 2]! * w, y + piece.uv[v * 2 + 1]! * h);
		for (const v of piece.index) out.index.push(first + v);
	}
	return out;
}

/**
 * A blink moves the lids alone, so only they are written. As floats: gltf-transform 4 writes sparse whole
 * numbers that are normalized as nothing but noughts.
 */
function lidsAlone(doc: Document) {
	for (const mesh of doc.getRoot().listMeshes())
		for (const part of mesh.listPrimitives())
			for (const target of part.listTargets())
				for (const it of target.listAttributes()) {
					const at: number[] = [];
					for (let v = 0; v < it.getCount(); v++)
						at.push(...it.getElement(v, []));
					it.setNormalized(false)
						.setArray(new Float32Array(at))
						.setSparse(true);
				}
}

/** Turns as whole numbers of two bytes: a hundredth of a degree is lost. */
function turnsInShort(doc: Document) {
	for (const clip of doc.getRoot().listAnimations())
		for (const channel of clip.listChannels()) {
			const to = channel.getSampler()!.getOutput()!;
			const from = to.getArray()!;
			if (channel.getTargetPath() !== "rotation" || to.getNormalized())
				continue;
			to.setArray(Int16Array.from(from, (n) => Math.round(n * 32767)));
			to.setNormalized(true);
		}
}

/**
 * Writes it. Nodes stand in the person's own pose, so that they stand so even where nothing moves them.
 * Feet are on the ground at the height of the soles.
 */
export async function fileOf(parts: Parts): Promise<Uint8Array<ArrayBuffer>> {
	const { model, rig, dressed, motions, laid, cloth } = parts;
	const { made, person, lift } = dressed;
	const { plain } = parts;
	const doc = new Document();
	// There is no other picture beside them for who cannot read these.
	if ([laid.skin, laid.eye, cloth].some((it) => it?.mime === "image/webp"))
		doc.createExtension(EXTTextureWebP).setRequired(true);
	doc.createExtension(KHRMeshQuantization).setRequired(true);
	const buffer = doc.createBuffer();
	const list = (
		type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4",
		array: Parameters<Accessor["setArray"]>[0],
	) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
	const own = plain ? undefined : doc.createExtension(KHRMaterialsUnlit);
	/** Drawn, it has its colours whatever lamp there is. */
	const flat = (name: string) =>
		doc
			.createMaterial(name)
			.setRoughnessFactor(1)
			.setMetallicFactor(0)
			.setExtension("KHR_materials_unlit", own?.createUnlit() ?? null);
	const material = (name: string, picture: Picture) =>
		flat(name).setBaseColorTexture(
			doc.createTexture(name).setMimeType(picture.mime).setImage(picture.bytes),
		);
	const round = flat("line").setBaseColorFactor([...ink, 1]);

	const joints = made.joints;
	const local = rig.names.map((_, j) => {
		const at = new Vector3().fromArray(joints, j * 3);
		const up = rig.parents[j]!;
		return up < 0 ? at : at.sub(new Vector3().fromArray(joints, up * 3));
	});
	const still = motions[0]!.at(0);
	const nodes = rig.names.map((name, j) => {
		const place = local[j]!.clone();
		if (rig.parents[j]! < 0) place.add(still.hips);
		return doc
			.createNode(name)
			.setTranslation(place.toArray())
			.setRotation(
				(still.turns.get(name) ?? new Quaternion()).toArray() as [
					number,
					number,
					number,
					number,
				],
			);
	});
	const whole = doc.createNode("person").setTranslation([0, lift, 0]);
	rig.parents.forEach((up, j) => {
		(up < 0 ? whole : nodes[up]!).addChild(nodes[j]!);
	});
	const back = new Float32Array(rig.names.length * 16);
	rig.names.forEach((_, j) => {
		back.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], j * 16);
		for (let k = 0; k < 3; k++) back[j * 16 + 12 + k] = -joints[j * 3 + k]!;
		back[j * 16 + 15] = 1;
	});
	const skin = doc
		.createSkin("bones")
		.setInverseBindMatrices(list("MAT4", back))
		.setSkeleton(nodes[0]!);
	for (const node of nodes) skin.addJoint(node);

	const primitive = (it: Sheet, of: Material) => {
		const many = it.at.length / 3 > 65535;
		const out = doc
			.createPrimitive()
			.setMaterial(of)
			.setAttribute("POSITION", list("VEC3", new Float32Array(it.at)))
			.setAttribute("JOINTS_0", list("VEC4", new Uint8Array(it.of)))
			.setAttribute(
				"WEIGHTS_0",
				list("VEC4", new Uint8Array(it.hold)).setNormalized(true),
			)
			.setIndices(
				list(
					"SCALAR",
					many ? new Uint32Array(it.index) : new Uint16Array(it.index),
				),
			);
		if (of !== round)
			out.setAttribute("TEXCOORD_0", list("VEC2", new Float32Array(it.uv)));
		// Without a lamp nobody asks which way it faces.
		if (plain)
			out.setAttribute("NORMAL", list("VEC3", new Float32Array(it.normal)));
		if (it.colour)
			out.setAttribute("COLOR_0", list("VEC3", new Float32Array(it.colour)));
		if (it.shut)
			out.addTarget(
				doc
					.createPrimitiveTarget("blink")
					.setAttribute(
						"POSITION",
						list("VEC3", new Float32Array(it.shut)).setSparse(true),
					),
			);
		return out;
	};
	const body = skinned(parts, dressed.bare, softened(model, made));
	const eyes = skinned(parts, model.parts.eye, made.normal);
	const worn = cloth ? clothed(parts, false) : sheet();
	const single = cloth ? clothed(parts, true) : sheet();
	const glass = cloth ? clothed(parts, false, true) : sheet();
	/** The dark shell round a sheet, on the same bones. */
	const outlined = (it: Sheet, wide: number): Sheet => ({
		...it,
		...shell(it.at, it.normal, it.index, (v) => it.line[v]!, wide),
		colour: undefined,
	});
	if (!plain) {
		const lit = (it: Sheet, more: Pick<Lit, "edge" | "takes" | "tone">) => ({
			at: Float32Array.from(it.at),
			normal: Float32Array.from(it.normal),
			of: Uint8Array.from(it.of),
			hold: Uint8Array.from(it.hold),
			index: it.index,
			casts: true,
			...more,
		});
		const dyed = (it: Sheet) => ({
			edge: 0.24,
			tone: (v: number) =>
				toneOf(cloth!.colour(it.uv[v * 2]!, it.uv[v * 2 + 1]!)),
		});
		const all = [
			{ it: body, more: { edge: 0.1, takes: true, tone: () => parts.tone } },
			{ it: worn, more: dyed(worn) },
			{ it: single, more: dyed(single) },
		];
		const colours = shaded(
			all.map(({ it, more }) => lit(it, more)),
			moved(rig, made.joints, still),
		);
		all.forEach(({ it }, i) => (it.colour = colours[i]));
	}
	const head = doc
		.createMesh("skin")
		.addPrimitive(primitive(body, material("skin", laid.skin)))
		.addPrimitive(primitive(eyes, material("eyes", laid.eye)))
		.setWeights([0])
		.setExtras({ targetNames: ["blink"] });
	if (!plain) head.addPrimitive(primitive(outlined(body, 0.0027), round));
	const skinNode = doc.createNode("skin").setMesh(head).setSkin(skin);
	whole.addChild(skinNode);
	if (cloth) {
		const wear = doc.createMesh("clothes");
		const dyed = material("clothes", cloth);
		const both = dyed.clone().setName("clothes, both sides");
		both.setDoubleSided(true);
		const panes = dyed
			.clone()
			.setName("clothes, glass")
			.setDoubleSided(true)
			.setAlphaMode("BLEND");
		for (const [it, of] of [
			[worn, dyed],
			[single, both],
			[glass, panes],
		] as const)
			if (it.index.length) wear.addPrimitive(primitive(it, of));
		if (!plain && worn.index.length)
			wear.addPrimitive(primitive(outlined(worn, 0.0032), round));
		whole.addChild(doc.createNode("clothes").setMesh(wear).setSkin(skin));
	}

	for (const motion of motions) {
		const clip = doc.createAnimation(motion.name);
		const steps = motion.speed
			? 24
			: Math.round(motion.seconds * (motion.name === "idle" ? 4 : 8));
		const times = Float32Array.from(
			{ length: steps + 1 },
			(_, i) => (i / steps) * motion.seconds,
		);
		const time = list("SCALAR", times);
		const stances = [...times].map((s) => motion.at(s));
		const channel = (
			node: (typeof nodes)[number],
			path: "rotation" | "translation" | "weights",
			at: Accessor,
			to: Accessor,
		) => {
			const sampler = doc.createAnimationSampler().setInput(at).setOutput(to);
			clip
				.addSampler(sampler)
				.addChannel(
					doc
						.createAnimationChannel()
						.setTargetNode(node)
						.setTargetPath(path)
						.setSampler(sampler),
				);
		};
		rig.names.forEach((name, j) => {
			// What keeps still stands as its node does.
			const rest = still.turns.get(name) ?? new Quaternion();
			if (
				stances.every(
					({ turns }) =>
						Math.abs((turns.get(name) ?? new Quaternion()).dot(rest)) >
						1 - 1e-7,
				)
			)
				return;
			let last = new Quaternion();
			const turns = stances.flatMap((stance) => {
				const now = (stance.turns.get(name) ?? new Quaternion()).clone();
				// The short way round from one to the next.
				if (now.dot(last) < 0) now.set(-now.x, -now.y, -now.z, -now.w);
				last = now;
				return now.toArray();
			});
			channel(
				nodes[j]!,
				"rotation",
				time,
				list("VEC4", new Float32Array(turns)),
			);
		});
		const hips = stances.flatMap((s) =>
			local[0]!.clone().add(s.hips).toArray(),
		);
		channel(
			nodes[0]!,
			"translation",
			time,
			list("VEC3", new Float32Array(hips)),
		);
		const lids = blinking(motion.seconds);
		const shut = Array.from(
			{ length: Math.round(motion.seconds * 100) + 1 },
			(_, i) => i / 100,
		);
		if (shut.some((s) => lids(s) > 0))
			channel(
				skinNode,
				"weights",
				list("SCALAR", new Float32Array(shut)),
				list("SCALAR", new Float32Array(shut.map(lids))),
			);
		if (motion.speed) clip.setExtras({ speed: motion.speed });
	}
	const scene = doc.createScene("person").addChild(whole);
	doc.getRoot().setDefaultScene(scene);
	scene.setExtras({ person: { ...person } });
	await doc.transform(
		dedup(),
		resample({ tolerance: 2e-4 }),
		prune({ keepAttributes: true }),
		quantize({
			quantizePosition: 14,
			quantizeNormal: 8,
			quantizeTexcoord: 12,
			quantizationVolume: "scene",
		}),
		lidsAlone,
		turnsInShort,
	);
	const io = new WebIO().registerExtensions([
		EXTTextureWebP,
		KHRMaterialsUnlit,
		KHRMeshQuantization,
	]);
	return new Uint8Array(await io.writeBinary(doc));
}
