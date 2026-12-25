import {
	Float32BufferAttribute,
	type IUniform,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	type Object3D,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../climate/atmosphere";
import type { ShadowMap } from "../sun-shadows";
import { cardFragment, cardVertex, GOES } from "../trees/far-glsl";
import { createTreeKit } from "../trees/kit";
import type { TreeStock } from "../trees/stock";
import type { V } from "../vector";
import {
	SPACING,
	type Standing,
	treeAt,
	type TreeSort,
	woodsOf,
} from "./grounds";
import type { Shrub } from "./shrubs";
import type { TourRoad } from "./tour";
import { underAt } from "./undergrowth";

/** Within so many metres of the eye a tree is whole; its picture stands for it as far as the last ones go. */
const WHOLE = 30;
const UNTIL = WHOLE + GOES + 1;
const LAST = 108;
/** What grows under them is seen so far. */
const UNDER = 82;
/** The eye goes no further than this before the trees are listed again. */
const LISTED = 3;

/** The trees of the gardens, by their places in ../trees/species.ts. */
const sorts: Readonly<Record<TreeSort, readonly number[]>> = {
	maple: [9, 10],
	pine: [7, 8],
	cedar: [3, 4],
	broad: [0, 2],
	cherry: [6, 15],
};
const TRAINED = 16;
export const gardenTrees = [...Object.values(sorts).flat(), TRAINED];

/** A cedar whose crown the oldest one's is made of. */
export const CROWN = 3;

/**
 * A tree with a place of its own: where it stands on the land, and how it is turned; a trained pine as it grew, if it
 * is not said which `model` it is and how much larger.
 */
export type Trained = { at: V; turn: number; model?: number; size?: number };

/**
 * The trees round a temple's gardens: whole ones near by, their pictures further off, and the courts' trained pines.
 * `base`: where on the land the scene's origin is; `grows` is told what grows under them whenever that changes.
 */
export function createGrove(
	renderer: WebGLRenderer,
	shared: Record<string, IUniform>,
	stock: TreeStock,
	shadowMap: ShadowMap,
	base: Vector2,
	grows: (shrubs: Shrub[]) => void,
) {
	const grove = new Scene();
	const kit = createTreeKit(grove, renderer, shared, stock, {
		roster: gardenTrees,
		sheds: true,
		woods: shadowMap,
		until: UNTIL,
	});
	const far = new InstancedBufferGeometry();
	far.setAttribute(
		"position",
		new Float32BufferAttribute(
			[-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
			3,
		),
	);
	far.setIndex([0, 1, 2, 0, 2, 3]);
	// (Room for a tree on each of the squares that are looked through.)
	const room = (Math.ceil((2 * LAST) / SPACING) + 1) ** 2 + 16;
	for (const name of ["aAt", "aKind"])
		far.setAttribute(
			name,
			new InstancedBufferAttribute(new Float32Array(room * 4), 4),
		);
	const cards = new Mesh(
		far,
		new ShaderMaterial({
			uniforms: {
				...shared,
				uCardNear: { value: WHOLE },
				uHole: { value: new Vector4(1, 1, -1, -1) },
				uCardGone: { value: new Vector2(LAST - 14, LAST) },
			},
			vertexShader: cardVertex,
			fragmentShader: cardFragment(shadowMap),
			alphaToCoverage: true,
			defines: { MODELS: kit.count, GONE: "1" },
		}),
	);
	cards.frustumCulled = false;
	grove.add(cards);
	/** Sees all that the walker's own camera may see close by, however wide the picture is. */
	const wide = new PerspectiveCamera(80, 2.6, 0.05, 40);
	/** The trees by their squares; none where none stands. */
	const squares = new Map<
		string,
		{ tree: Standing | undefined; under: Shrub[] }
	>();
	let listedAt: readonly [number, number] | undefined;

	/** Lists the trees round the eye: those near by for the kit, the pictures of those further off. */
	function plant(
		road: TourRoad,
		here: number,
		eye: readonly [number, number],
		trained: Iterable<Trained>,
	) {
		const [x, z] = eye;
		const woodAt = woodsOf(road, here - 2 * LAST, here + 2 * LAST);
		const near: number[] = [];
		const at: number[] = [];
		const kind: number[] = [];
		const shrubs: Shrub[] = [];
		const [i0, i1, j0, j1] = [x - LAST, x + LAST, z - LAST, z + LAST].map((v) =>
			Math.floor(v / SPACING),
		) as [number, number, number, number];
		for (const key of squares.keys()) {
			const [i, j] = key.split(",").map(Number) as [number, number];
			if (i < i0 || i > i1 || j < j0 || j > j1) squares.delete(key);
		}
		for (let i = i0; i <= i1; i++)
			for (let j = j0; j <= j1; j++) {
				const key = `${i},${j}`;
				if (!squares.has(key))
					squares.set(key, {
						tree: treeAt(road.seed, i, j, woodAt),
						under: underAt(road.seed, i, j, woodAt),
					});
				const { tree, under } = squares.get(key)!;
				for (const one of under)
					if (Math.hypot(one.at[0] - x, one.at[2] - z) < UNDER)
						shrubs.push(one);
				if (!tree) continue;
				const off = Math.hypot(tree.x - x, tree.z - z);
				if (off > LAST + LISTED) continue;
				const own = sorts[tree.sort];
				const model = own[tree.seed % own.length]!;
				const place = [
					tree.x - base.x,
					tree.high - 0.1,
					tree.z - base.y,
				] as const;
				if (off < UNTIL + LISTED)
					near.push(
						model,
						...place,
						tree.tall / kit.heightOf(model),
						tree.turn,
						tree.seed,
						tree.shade,
					);
				if (off > WHOLE - LISTED) {
					at.push(...place, tree.tall);
					// (The pictures go by the kit's own rows.)
					kind.push(
						gardenTrees.indexOf(model),
						tree.seed,
						tree.shade,
						tree.turn,
					);
				}
			}
		for (const {
			at: [px, py, pz],
			turn,
			model = TRAINED,
			size = 1,
		} of trained) {
			const off = Math.hypot(px - x, pz - z);
			const place = [px - base.x, py, pz - base.y] as const;
			if (off < UNTIL + LISTED) near.push(model, ...place, size, turn, 7, 1);
			if (off > WHOLE - LISTED && off < LAST) {
				at.push(...place, size * kit.heightOf(model));
				kind.push(gardenTrees.indexOf(model), 7, 1, turn);
			}
		}
		grows(shrubs);
		kit.plant(near, x - base.x, z - base.y, {
			about: LISTED,
			base: [base.x, base.y],
		});
		for (const [name, list] of Object.entries({ aAt: at, aKind: kind })) {
			const own = far.getAttribute(name) as InstancedBufferAttribute;
			own.set(list);
			own.needsUpdate = true;
		}
		far.instanceCount = at.length / 4;
		cards.visible = at.length > 0;
		listedAt = eye;
	}

	let season = Number.NaN;
	const aim = new Vector3();
	return {
		scene: grove,
		/** Lists the trees anew before the next picture: the origin has moved, or a pine has come. */
		stale() {
			listedAt = undefined;
		},
		/** Another road: none of its trees is where one stood. */
		forget() {
			squares.clear();
			listedAt = undefined;
		},
		/** Before each picture: where on the land the eye is, `here` metres along `road`, and the pines that stand by now. */
		keep(
			road: TourRoad,
			here: number,
			eye: readonly [number, number],
			trained: () => Iterable<Trained>,
		) {
			if (
				!listedAt ||
				Math.hypot(eye[0] - listedAt[0], eye[1] - listedAt[1]) > LISTED
			)
				plant(road, here, eye, trained());
		},
		/**
		 * Then, before the `casters` are drawn into the map of shadows. `place` and `forward` are in the scene. For who
		 * `stays` in it the wind was always as it is.
		 */
		light(
			day: Atmosphere,
			stays: boolean,
			clock: number,
			place: Vector3,
			forward: Vector3,
			casters: Object3D,
		) {
			if (day.season !== season) kit.season((season = day.season));
			wide.position.copy(place);
			wide.lookAt(aim.copy(place).add(forward));
			wide.updateMatrixWorld();
			kit.closeUp(wide);
			kit.blow({ ...day, always: stays }, clock);
			kit.paint("", clock, false);
			for (const { mesh, caster } of kit.draws) {
				if (!caster) continue;
				if (!caster.parent) casters.add(caster);
				caster.position.copy(mesh.position);
			}
		},
		dispose() {
			kit.dispose();
			far.dispose();
			cards.material.dispose();
		},
	};
}
