/** Draws a thing that a function makes (../things) for the stage: painted as those who hold it are, its lid on its joint. */
import { Group, type Object3D, Vector3 } from "three";
import type { Mesh } from "../algorithms/mesh";
import { mix, type V } from "../algorithms/vector";
import { heldFiles } from "../parts/household/held-files";
import { stuffNames, type StuffName, stuffOf } from "../parts/household/kinds";
import { fetchThings } from "../parts/household/read";
import type { Bulk, PropDrawn } from "../player/drawn";
import type { Part } from "../things/kit/thing";
import { colourAt, coloursOf, cutFor } from "../things/kit/washes";
import { celled, METAL_SHADE, SHADE } from "./cel";
import { colourOf, content, isLit, stream, turning } from "./changing";
import type { HouseholdFile } from "./household";
import { grainOf } from "./grain-glsl";
import { laidOut } from "./laid";
import {
	floatsOf,
	heldOf,
	type Held,
	isUnderfoot,
	overOf,
	type Staged,
} from "./made";
import { strung, strungOn } from "./strung";
import { written } from "./written";

type Rgb = readonly [number, number, number];
/** How much darker a thing is towards its foot. */
const FOOT = 0.84;

/** So much of a metal is what furniture has of one, and so much of what is behind it glass hides on a stage. */
const METAL = 0.55;
const GLASS = 0.34;
/** A stuff of the household without its pattern: one colour, and what it is lower down; `grained`: with what is seen of that. */
function paintOf(stuff: StuffName, grained: boolean) {
	const { colour, look, metal, hides } = stuffOf(stuff);
	const rgb = (k: number) => colour.map((c) => (c / 255) * k) as never as Rgb;
	if (isLit(stuff))
		return { from: rgb(1), to: rgb(1), shade: [1, 1, 1] as const, thin: true };
	const grain = grained ? grainOf(look, metal) : undefined;
	return {
		from: rgb(1),
		to: rgb(FOOT),
		shade: grain === "metal" ? METAL_SHADE : SHADE,
		...(grain && { grain }),
		...(grain === "metal" && { metal: METAL }),
		...(hides !== undefined && { covers: hides }),
		...(grain === "glass" && hides === undefined && { covers: GLASS }),
	};
}

type Shaped = Pick<Part, "stuff" | "shape" | "washes">;
/** Shapes of one colour as one, from the middle of the thing; `much` grows from its top to its foot. */
function joined(
	whole: readonly Shaped[],
	{ placed, turned, size }: Held,
): Mesh {
	const parts = whole.map((part) =>
		part.washes ? { ...part, shape: cutFor(part.shape, part.washes) } : part,
	);
	const many = parts.reduce((n, { shape }) => n + shape.position.length, 0);
	const faces = parts.reduce((n, { shape }) => n + shape.index.length, 0);
	const [position, normal] = [new Float32Array(many), new Float32Array(many)];
	const much = new Float32Array(many / 3);
	const piece = new Float32Array(many / 3);
	const index = new Uint32Array(faces);
	const washes = parts.some((part) => part.washes);
	const painted = new Float32Array(washes ? many : 0);
	let [corner, face] = [0, 0];
	for (const [k, { shape, stuff, washes }] of parts.entries()) {
		if (washes)
			painted.set(
				coloursOf(shape, colourAt(stuff, washes, colourOf)).map(
					(c, i) =>
						c *
						(isLit(stuff)
							? 1
							: mix(FOOT, 1, shape.position[i - (i % 3) + 1]! / size[1])),
				),
				corner * 3,
			);
		piece.fill(k, corner, corner + shape.position.length / 3);
		for (let i = 0; i < shape.index.length; i++)
			index[face++] = shape.index[i]! + corner;
		for (let i = 0; i < shape.position.length; i += 3) {
			const [x, y, z] = shape.position.subarray(i, i + 3) as never as Rgb;
			position.set(placed([x, y, z]), corner * 3);
			const [a, b, c] = shape.normal.subarray(i, i + 3) as never as Rgb;
			normal.set(turned([a, b, c]), corner * 3);
			much[corner++] = 1 - y / size[1];
		}
	}
	return {
		position,
		normal,
		index,
		extra: {
			much: { size: 1, data: much },
			piece: { size: 1, data: piece },
			...(washes && { painted: { size: 3, data: painted } }),
		},
	};
}

/** All that is painted the same is drawn at once. */
function drawn(
	parts: readonly Shaped[],
	held: Held,
	grained = false,
	within?: StuffName,
) {
	const kinds = Map.groupBy(parts, ({ stuff, washes }) =>
		JSON.stringify([paintOf(stuff, grained), washes]),
	);
	const { bites, round = 0 } = held.uses?.eat ?? {};
	return celled(
		[...kinds.values()].map(
			(same) => [joined(same, held), paintOf(same[0]!.stuff, grained)] as const,
		),
		bites && within && { bites, round, within: colourOf(within) },
	);
}

/** The shapes that are in a file. */
async function shapesIn(file: HouseholdFile): Promise<Shaped[]> {
	const { [file]: thing } = await fetchThings({ [file]: heldFiles[file] });
	return thing!.parts.map(({ stuff, position, normal, index }) => ({
		stuff: stuffNames[stuff]!,
		shape: {
			position: new Float32Array(position),
			normal: new Float32Array(normal),
			index: new Uint32Array(index),
			extra: {},
		},
	}));
}

/** What takes up its room from its foot up: as a roll along the longer of its sides, or upright, if it is built in and that high. */
function bulkOf({ size, middle, works }: Held): Bulk {
	const [wide, high, deep] = size;
	const round = Math.min(wide, high, deep) / 2;
	if (works && high > Math.max(wide, deep)) {
		const foot = round - middle;
		return { from: [0, foot, 0], to: [0, foot + high - 2 * round, 0], round };
	}
	// (What is flat stands on less than all of it, as a plate does.)
	const foot = high < Math.min(wide, deep) / 3 ? 0.7 : 1;
	const [x, z] = [wide, deep].map((it) => Math.max(0, (it / 2) * foot - round));
	const y = round - middle;
	return x! > z!
		? { from: [-x!, y, 0], to: [x!, y, 0], round }
		: { from: [0, y, -z!], to: [0, y, z!], round };
}

/** Metres over the ground up to which a corner is of a foot. */
const FOOTING = 0.03;
/** How it goes over backwards that one sits on: about its hind feet, until it lies on whatever of it comes down first. */
function topplesOf({ thing, placed, middle }: Held) {
	const all = thing.parts.flatMap(({ shape: { position } }) =>
		Array.from({ length: position.length / 3 }, (_, i) =>
			placed(position.subarray(i * 3, i * 3 + 3) as never as V),
		),
	);
	// (Whoever sits on it has its back at +z behind them.)
	const feet = Math.max(
		...all.filter(([, y]) => y + middle < FOOTING).map(([, , z]) => z),
	);
	const lies = Math.min(
		...all
			.filter(([, y]) => y + middle > 0.1)
			.map(([, y, z]) => Math.atan2(y + middle, z - feet)),
	);
	return { feet, lies };
}

/** What draws a thing, whatever is asked of it. */
export const drawnBy =
	(make: Staged) =>
	(asked?: Readonly<Record<string, unknown>>): PropDrawn => {
		const held = heldOf(make, asked);
		const { thing, grips, uses, works, middle, opens, placed, turned } = held;
		const { joints = [], seconds = [], fills, pours } = thing;
		const { steers } = held;
		const object = new Group();
		object.matrixAutoUpdate = false;
		const bulks = isUnderfoot(held) ? [] : [bulkOf(held)];
		const gone: { dispose(): void }[] = [];
		const put = <T extends { object: Object3D; dispose(): void }>(it: T) => {
			object.add(it.object);
			gone.push(it);
			return it;
		};
		/** What turns: as a hand works it where it stands, or as it is opened. */
		const moving = joints.flatMap(({ name, at, turns }) => {
			if (!turns || !(works || steers || name === opens?.joint.name)) return [];
			const parts = thing.parts.filter(({ on }) => on === name);
			const turn = turning(placed(at), turned(turns.about));
			return [{ name, parts, most: turns.most, turn }];
		});
		const names = moving.map(({ name }) => name);
		let over = false;
		/** How much of it is eaten, and what shows that as soon as its file is there. */
		let eaten = 0;
		let bite: ((much: number) => void) | undefined;
		const shapes =
			make.file &&
			shapesIn(make.file).then((parts) => {
				if (over) return;
				({ bite } = put(drawn(parts, held, make.grained, make.within)));
				bite?.(eaten);
			});
		for (const { laid, ...part } of thing.parts)
			if (laid) put(laidOut({ ...part, laid }, { middle, away: !!make.away }));
		const others = thing.parts.filter(({ laid }) => !laid);
		if (!shapes && others.length)
			({ bite } = put(
				drawn(
					others.filter(
						(part) =>
							!(thing.strung && strungOn(part)) &&
							(part.on === undefined || !names.includes(part.on)),
					),
					held,
					make.grained,
					make.within,
				),
			));
		const lids = moving.map(({ parts, ...rest }) => ({
			...rest,
			lid: put(drawn(parts, held, make.grained)).object,
		}));
		const draws =
			thing.strung &&
			strung(held, (parts) => put(drawn(parts, held, make.grained)).object);
		const text = thing.faces && put(written(thing.faces, held));
		const ready = shapes ?? text?.ready;
		// (Whoever waits for it is told if it fails; that nobody waits is no error.)
		ready?.catch(() => {});
		type Lid = (typeof lids)[number];
		const turnTo = (by: (most: number) => number) => {
			for (const { lid, most, turn } of lids) {
				turn(lid.matrix, by(most));
				lid.matrixWorldNeedsUpdate = true;
			}
		};
		const grown = seconds.map(({ from, ...part }) => {
			const { object } = put(drawn([part], held));
			// (A flame has no shadow, and water next to none.)
			object.traverse((it) => {
				it.castShadow = false;
			});
			return { from: new Vector3(...placed(from)), object };
		});
		const within = fills && put(content(fills, middle));
		const runs = pours && put(stream(placed(pours.at), turned(pours.way)));
		const changes =
			works !== undefined || !!within || !!make.within || seconds.length > 0;
		const turns = (much: number) => {
			within?.set(much);
			eaten = much;
			bite?.(much);
			if (works) turnTo((most) => most * much);
			for (const { from, object } of grown) {
				object.visible = much > 0.02;
				object.matrix
					.makeScale(much, much, much)
					.setPosition(from.clone().multiplyScalar(1 - much));
				object.matrixWorldNeedsUpdate = true;
			}
		};
		turns(0);
		const steered = steers && {
			/** The wheel goes round with its arm. */
			set(near: number, by: number) {
				const [arm, wheel] = ["arm", "wheel"].map((it) =>
					lids.find(({ name }) => name === it)!,
				) as [Lid, Lid];
				arm.turn(arm.lid.matrix, arm.most * (1 - near));
				wheel.turn(wheel.lid.matrix, by);
				wheel.lid.matrix.premultiply(arm.lid.matrix);
				for (const { lid } of [arm, wheel]) lid.matrixWorldNeedsUpdate = true;
			},
			grips: steers,
		};
		steered?.set(0, 0);
		return {
			object,
			...(ready && { ready }),
			grips,
			...(uses && Object.keys(uses).length > 0 && { uses }),
			...(thing.spots?.seat && { topples: topplesOf(held) }),
			lies: middle,
			floats: floatsOf(held),
			...(changes && { turns }),
			...(works && { works }),
			...(steered && { steers: steered }),
			...(draws && { draws }),
			...(make.wears && { wears: { on: make.wears } }),
			...(text?.ready && { writes: text.set }),
			...(within && {
				fills: {
					brim: held.size[1] - middle,
					top: within.top,
					colour: within.colour,
				},
			}),
			...(runs && {
				pours: (to?: V, colour?: V) =>
					runs.set(to, pours!.stuff ? colourOf(pours!.stuff) : colour),
			}),
			bulks: () => bulks,
			...(opens && {
				opens: {
					set(much: number, flat?: boolean) {
						const more = (most: number) =>
							flat ? Math.max(0, Math.PI - most) : 0;
						turnTo((most) => most * much + more(most) * overOf(much));
					},
					grips: opens.grips,
					inside: opens.inside,
					floor: true as const,
				},
			}),
			dispose() {
				over = true;
				for (const each of gone) each.dispose();
			},
		};
	};
