import {
	DataArrayTexture,
	DataTexture,
	DataUtils,
	Float32BufferAttribute,
	Group as Together,
	HalfFloatType,
	type IUniform,
	LinearFilter,
	Mesh,
	RGBAFormat,
	ShaderMaterial,
	type Texture,
	Vector4,
} from "three";
import { atOnce } from "../making";
import { sub } from "../vector";
import type { Works } from "../works/shape";
import { createSceneWorks } from "../works/three";
import type { Ground } from "./banks";
import { verandaOf } from "./built";
import type { Garden } from "./compose";
import { fenceOf } from "./fences";
import { furrowTable, SHEETS, table } from "./furrows";
import {
	bankFragment,
	bankVertex,
	courtVertex,
	groundFragment,
	landFragment,
	landVertex,
	moss,
	thingFragment,
	thingVertex,
} from "./glsl";
import { createBeyond } from "./beyond-three";
import { groundUnder, mounding, sheeting } from "./islands";
import { asItIs, court, type Place, veranda } from "./kinds";
import { patterns } from "./raking";
import { rimOf } from "./rim";
import { edgeAt } from "./shore";
import { squareMoss, squareStones } from "./squares";
import type { GardenShapes } from "./load";
import { stepOf, type Thing } from "./models";
import { stonesOf } from "./stones";
import { skinned, skins, surfaceOf } from "./surfaces";
import { thingsGeometry } from "./things";

/** Numbers that the card may blend between, on every card. */
function smoothed<T extends Texture>(texture: T) {
	texture.format = RGBAFormat;
	texture.type = HalfFloatType;
	texture.minFilter = texture.magFilter = LinearFilter;
	texture.generateMipmaps = false;
	texture.needsUpdate = true;
	return texture;
}
const halves = (values: Float32Array) =>
	Uint16Array.from(values, (v) => DataUtils.toHalfFloat(v));

/** How far the ground goes on past the court on either side, and behind the veranda's edge. */
const ASIDE = veranda.past + 1.2;
const BEHIND = -veranda.wide - 1;

/** What a court is laid with. */
export type Laying = {
	garden: Garden;
	/** What else stands there. */
	more?: { works?: readonly Works[]; things?: readonly Thing[] };
};
export type Laid = {
	group: Together;
	/** Its ground, for tests. */
	ground: Mesh;
	/** Those of its meshes that throw shadows. */
	casters: readonly Mesh[];
	/** The moss by a path with its tufts: a mirror need not show it. */
	tufts?: Mesh;
	clear(): void;
};

/**
 * Dry gardens for a three.js scene, and the ground, the moss and what is built between them. `light`: `common`,
 * `groundNoise`, `shadowGlsl` and `landLight`, with `uniforms` and `uBase` (where the scene's origin is on the land) for
 * them; `shapes`: what `loadGarden` (./load.ts) fetched. They stay the caller's, who may lay them in another garden and
 * frees them.
 */
export function createSceneGarden(options: {
	uniforms: Record<string, IUniform>;
	light: string;
	shapes: GardenShapes;
}) {
	const { uniforms, light, shapes } = options;
	const furrows = smoothed(
		new DataArrayTexture(
			halves(furrowTable()),
			table.suns,
			table.looks,
			SHEETS,
		),
	);
	const thing = new ShaderMaterial({
		uniforms,
		vertexShader: thingVertex,
		fragmentShader: thingFragment(light),
	});
	const land = new ShaderMaterial({
		uniforms,
		vertexShader: landVertex,
		fragmentShader: landFragment(light),
	});
	const works = createSceneWorks({ uniforms, light });
	const beyond = createBeyond({ uniforms, light });
	const laid = new Set<() => void>();
	let gone = false;

	/** Moss with these `own` numbers besides the scene's. */
	const mossOf = (own: Record<string, IUniform>) =>
		new ShaderMaterial({
			uniforms: { ...uniforms, uSorts: { value: 0 }, ...own },
			vertexShader: bankVertex,
			fragmentShader: bankFragment(light),
			// (Its tufts' edges are as smooth as the picture's own samples make them.)
			alphaToCoverage: true,
		});
	// Moss by a path has no stones in it, and its places are the land's.
	const bare = smoothed(
		new DataTexture(halves(new Float32Array([9, 1, 0, 2])), 1, 1),
	);
	const wayside = mossOf({
		uCourt: { value: new Vector4(1, 0, 0, 1) },
		uIslands: { value: bare },
	});

	/** Puts meshes together that go together; `also` lets go of what they alone have. */
	function whole(
		meshes: readonly Mesh[],
		casters: readonly Mesh[],
		ground: Mesh,
		also: () => void = () => {},
	): Laid {
		const group = new Together();
		group.add(...meshes);
		const clear = () => {
			if (!laid.delete(clear)) return;
			group.removeFromParent();
			for (const mesh of meshes) mesh.geometry.dispose();
			also();
		};
		laid.add(clear);
		return { group, ground, casters, clear };
	}
	const stillThere = () => {
		if (gone) throw new Error("this garden is disposed of");
	};

	/** A court, bit by bit: a picture may be drawn each time it yields. */
	function* laying(
		place: Place,
		{ garden, more = {} }: Laying,
	): Generator<void, Laid> {
		stillThere();
		const { groups, raking, seed, fence, rim, water } = garden;
		const shore = groups.find((group) => group.shore)?.shore;
		const { sheet, across, down } = yield* sheeting(groups);
		yield;
		const banks: Ground[] = [];
		for (const group of groups)
			if (!group.heap) banks.push(yield* mounding(group));
		if (garden.theme === "board") banks.push(squareMoss(seed));
		yield;
		// (Where no wall hides it the ground goes on outside.)
		if (rim) banks.push(yield* rimOf(rim, water));
		yield;
		const zero = place(0, 0, 0);
		const right = sub(place(1, 0, 0), zero);
		const away = sub(place(0, 0, 1), zero);
		const side = court.wide / 2 + ASIDE;
		const [half, back] = rim
			? [court.side + court.kerb, court.sand[1] + court.kerb]
			: [side, court.deep + 0.4];
		const surface = surfaceOf(
			[
				[-side, 0, BEHIND],
				[side, 0, BEHIND],
				[-side, 0, court.sand[0]],
				[side, 0, court.sand[0]],
				[-half, 0, court.sand[0]],
				[half, 0, court.sand[0]],
				[-half, 0, back],
				[half, 0, back],
			],
			[0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6],
			place,
		);
		const mossy = banks.map(({ places, index }) =>
			surfaceOf(places, index, place, skins(moss.layers)),
		);
		yield;
		const things = thingsGeometry(
			[
				...stonesOf(groups, place, groundUnder),
				...stonesOf(garden.outside, place, (_, { right, away }) =>
					rim!(right, away),
				),
				...stepOf(place),
				...(more.things ?? []),
			],
			shapes,
		);
		const built: Mesh[] = [];
		for (const make of [
			() => verandaOf(place, seed),
			() =>
				fenceOf(
					place,
					fence,
					seed % 997,
					shore && !shore.closed
						? [edgeAt(shore, -court.side), edgeAt(shore, court.side)]
						: undefined,
				),
			...(garden.theme === "board" ? [() => squareStones(place, seed)] : []),
			...(more.works ?? []).map((own) => () => own),
		]) {
			yield;
			built.push(works.build(make()));
		}
		const islands = smoothed(new DataTexture(halves(sheet), across, down));
		const sorts = { uSorts: { value: garden.theme === "moss" ? 1 : 0 } };
		const own = {
			uCourt: { value: new Vector4(right[0], right[2], away[0], away[2]) },
			uIslands: { value: islands },
		};
		const bank = mossOf({ ...own, ...sorts });
		const sand = new ShaderMaterial({
			uniforms: {
				...uniforms,
				...own,
				...sorts,
				uFurrows: { value: furrows },
				uRake: {
					value: new Vector4(
						patterns[raking.pattern],
						raking.apart,
						...raking.band,
					),
				},
				uSwell: { value: new Vector4(...raking.swell) },
				uDrawn: {
					value: new Vector4(...raking.from, raking.size, raking.rings),
				},
			},
			vertexShader: courtVertex,
			fragmentShader: groundFragment(light),
		});
		const ground = new Mesh(surface, sand);
		// (The sand last: it takes the longest to draw, and only what is not hidden is drawn.)
		ground.renderOrder = 2;
		const stood = new Mesh(things, thing);
		const meshes = [ground, ...mossy.map((one) => skinned(one, bank)), stood];
		yield;
		stillThere();
		const also = beyond.of(garden, place, own);
		return whole(
			[...meshes, ...also.meshes, ...built],
			[...built, stood, ...also.casters],
			ground,
			() => {
				also.clear();
				sand.dispose();
				bank.dispose();
				islands.dispose();
			},
		);
	}

	return {
		laying,
		/** The same at once. */
		lay: (place: Place, what: Laying) => atOnce(laying(place, what)),
		/** The land beside the way: plain ground, moss with its tufts, and what is built and stands there. */
		wayside(what: {
			/** Where on the land the places are counted from. */
			origin: readonly [number, number];
			land?: Ground;
			moss?: Ground;
			works: readonly Works[];
			things: readonly Thing[];
			streams?: readonly Parameters<typeof beyond.stream>[0][];
		}): Laid {
			stillThere();
			const { origin, land: plain, moss: soft } = what;
			const ground: Mesh[] = [];
			if (soft) {
				const tufted = surfaceOf(
					soft.places,
					soft.index,
					asItIs,
					skins(moss.layers),
					soft.floors,
				);
				// (Its tufts go by the land's places, as the plain ground's do; all of it lies open.)
				tufted.setAttribute(
					"aAt",
					new Float32BufferAttribute(
						soft.places.flatMap(([x, , z]) => [
							x + origin[0],
							1,
							z + origin[1],
						]),
						3,
					),
				);
				ground.push(skinned(tufted, wayside));
			}
			if (plain) {
				const under = skinned(
					surfaceOf(plain.places, plain.index, asItIs, undefined, plain.floors),
					land,
				);
				under.renderOrder = 2;
				ground.push(under);
			}
			const built = what.works.map((own) => works.build(own));
			const stood = new Mesh(thingsGeometry(what.things, shapes), thing);
			return {
				...whole(
					[
						...ground,
						...(what.streams ?? []).map(beyond.stream),
						stood,
						...built,
					],
					[...built, stood],
					ground.at(-1)!,
				),
				tufts: soft && ground[0],
			};
		},
		/** What the plain ground is drawn with: its corners have places and normals. */
		land,
		dispose() {
			gone = true;
			for (const clear of laid) clear();
			for (const one of [furrows, thing, land, works, bare, wayside, beyond])
				one.dispose();
		},
	};
}
