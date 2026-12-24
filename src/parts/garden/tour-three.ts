import {
	DoubleSide,
	Group,
	Matrix4,
	Mesh,
	type PerspectiveCamera,
	PlaneGeometry,
	ShaderMaterial,
	Vector2,
	Vector3,
	type WebGLRenderer,
} from "three";
import type { Atmosphere } from "../climate/atmosphere";
import { common, groundNoise, landLight } from "../climate/glsl";
import { createClimateUniforms } from "../climate/three";
import type { Finish } from "../post";
import type { SceneSky } from "../sky/three";
import { createSunShadows, shadowGlsl, type ShadowMap } from "../sun-shadows";
import type { Side } from "../town/kinds";
import type { TreeStock } from "../trees/stock";
import { createBamboo } from "./bamboo-three";
import { corridorPiece, courtPiece, pathPiece } from "./furnish";
import {
	bambooPiece,
	cedarsPiece,
	pagodaPiece,
	pondPiece,
} from "./furnish-paths";
import { LAND } from "./grounds";
import { createGrove, type Trained } from "./grove-three";
import type { GardenShapes } from "./load";
import { createFar } from "./far-three";
import { createShrubs } from "./shrubs-three";
import type { Wayside } from "./standing";
import { createSceneGarden, type Laid } from "./three";
import {
	type District,
	roofAt,
	seedOf,
	type Span,
	spansOf,
	type TourRoad,
} from "./tour";
import { createPonds } from "./pond-three";
import type { V } from "../vector";

/** Metres behind the eye and before it within which what is built stands. */
const BEHIND = 34;
const AHEAD = 104;
/** Milliseconds of a picture that go into building what is ahead. */
const SHARE = 7;

const shadowMap: ShadowMap = {
	size: 2048,
	half: 30,
	away: 115,
	far: 205,
	soft: 0.06,
	lift: 0.025,
	bias: 0.015,
};
/** Metres ahead of the eye to the middle of the map. */
const BEFORE = 15;
/** As the walk's in the open country; and where a post meets a floor, or a stone the moss, it is dark. */
export const gardenFinish: Finish = {
	knee: 0.58,
	peak: 0.91,
	halvings: 2,
	glow: 1,
	veil: 0,
	shade: { strength: 0.6, wide: 0.6, reach: 45, even: true },
	steady: true,
};

const size = new Vector2();
/** Metres that a pixel covers a metre from the camera. */
const pixelOf = (renderer: WebGLRenderer, camera: PerspectiveCamera) =>
	2 /
	(camera.projectionMatrix.elements[5]! *
		renderer.getDrawingBufferSize(size).y);

/**
 * A temple's gardens (./tour.ts) for a three.js scene, made as one goes along the way through them: `group` goes into
 * the scene, whose sky (`heaven`) they are lit by. Before each picture: `keep` where the eye is, then `light`.
 * `shapes` and `stock` stay the caller's.
 */
export function createSceneTour(
	renderer: WebGLRenderer,
	heaven: SceneSky,
	shapes: GardenShapes,
	stock: TreeStock,
	firstRoad: TourRoad,
) {
	let road = firstRoad;
	const climate = createClimateUniforms();
	const base = new Vector2();
	const shared = {
		...heaven.map,
		...climate.uniforms,
		uBase: { value: base },
		uShadowMap: { value: null },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
	};
	const light = `${common}\n${groundNoise}\n${shadowGlsl(shadowMap)}\n${landLight}`;
	const garden = createSceneGarden({ uniforms: shared, light, shapes });
	const group = new Group();

	// The ground between all that, as far as one sees.
	const plain = new Mesh(
		new PlaneGeometry(700, 700, 14, 14).rotateX(-Math.PI / 2),
		garden.land,
	);
	plain.frustumCulled = false;
	plain.renderOrder = 3;
	group.add(plain);

	const far = createFar({ uniforms: shared, light });
	group.add(far.mesh);
	const shrubs = createShrubs({ uniforms: shared, light, base });
	group.add(shrubs.group);
	const grove = createGrove(
		renderer,
		shared,
		stock,
		shadowMap,
		base,
		shrubs.grow,
	);
	group.add(grove.scene);
	const bamboo = createBamboo({ uniforms: shared, light, base });
	group.add(bamboo.group);
	const ponds = createPonds({
		uniforms: shared,
		light,
		base,
		carp: shapes.carp.near,
		scene: group,
	});
	group.add(ponds.group);
	const shadows = createSunShadows(renderer, shared, shadowMap);
	shadows.casters.add(...bamboo.casters, ...shrubs.casters);
	const caster = new ShaderMaterial({
		vertexShader:
			"void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
		fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
		side: DoubleSide,
	});

	type Piece = {
		span: Span;
		origin: readonly [number, number];
		/** What is still to be built of it. */
		work?: Generator<void, Laid>;
		laid?: Laid;
		casters: Mesh[];
		trained: readonly Trained[];
		/** What else goes when it goes: its canes, its water. */
		also: (() => void)[];
	};
	/** By where they begin. */
	const pieces = new Map<number, Piece>();

	const standing = (piece: Piece) => {
		const { origin, laid, casters } = piece;
		for (const one of [laid!.group, ...casters])
			one.position.set(origin[0] - base.x, 0, origin[1] - base.y);
	};
	const onLand = <T extends { at: V }>(
		[ox, oz]: Piece["origin"],
		all: readonly T[] = [],
	): T[] =>
		all.map((one) => ({
			...one,
			at: [one.at[0] + ox, one.at[1], one.at[2] + oz],
		}));
	function* wayside(
		piece: Piece,
		making: Generator<void, Wayside>,
	): Generator<void, Laid> {
		const what = yield* making;
		yield;
		piece.trained = onLand(piece.origin, what.trees);
		if (what.shrubs)
			piece.also.push(shrubs.stand(onLand(piece.origin, what.shrubs)));
		if (what.canes) piece.also.push(bamboo.stand(what.canes));
		if (what.pond) piece.also.push(ponds.fill(what.pond));
		return garden.wayside(what);
	}
	const beside: Readonly<Record<Exclude<District, "court">, typeof pondPiece>> =
		{
			gate: pathPiece,
			corridor: corridorPiece,
			pond: pondPiece,
			pagoda: pagodaPiece,
			bamboo: bambooPiece,
			cedars: cedarsPiece,
		};
	function begin(span: Span): Piece {
		const { x, z } = road.at(span.from);
		const origin = [Math.round(x), Math.round(z)] as const;
		const piece: Piece = { span, origin, casters: [], trained: [], also: [] };
		if (span.district === "court") {
			const { place, laying, trees } = courtPiece(road, span, origin);
			piece.trained = onLand(origin, trees);
			piece.work = garden.laying(place, laying());
		} else
			piece.work = wayside(
				piece,
				beside[span.district](road, span, origin, seedOf(road, span)),
			);
		return piece;
	}
	/** Goes on with a piece's work until it is there, or `until` that time of the clock. */
	function build(piece: Piece, until: number) {
		while (piece.work) {
			const { done, value } = piece.work.next();
			if (done) {
				piece.work = undefined;
				piece.laid = value;
				group.add(value.group);
				piece.casters = value.casters.map((mesh) => {
					const one = new Mesh(mesh.geometry, caster);
					one.frustumCulled = false;
					return one;
				});
				shadows.casters.add(...piece.casters);
				standing(piece);
				if (piece.trained.length) grove.stale();
			} else if (performance.now() > until) return;
		}
	}
	function drop(piece: Piece) {
		if (piece.casters.length) shadows.casters.remove(...piece.casters);
		piece.laid?.clear();
		for (const goes of piece.also) goes();
		pieces.delete(piece.span.from);
	}
	function dropAll() {
		for (const piece of pieces.values()) drop(piece);
		grove.forget();
	}
	function* pines() {
		for (const { laid, trained } of pieces.values()) if (laid) yield* trained;
	}

	const focus = new Vector3();
	const origin = new Vector3();
	return {
		group,
		/** Another road: all that was built goes. */
		along(next: TourRoad) {
			dropAll();
			road = next;
		},
		/**
		 * Builds what is missing round the eye, `here` metres along the way at `place` (x and z in the world), a little
		 * for each picture, or with `whole` all of it at once.
		 */
		keep(here: number, place: readonly [number, number], whole: boolean) {
			const wanted = spansOf(road, here - BEHIND, here + AHEAD);
			const starts = new Set(wanted.map(({ from }) => from));
			for (const piece of pieces.values())
				if (!starts.has(piece.span.from)) drop(piece);
			for (const span of wanted)
				if (!pieces.has(span.from)) pieces.set(span.from, begin(span));
			const until = whole ? Infinity : performance.now() + SHARE;
			for (const piece of [...pieces.values()].sort(
				(a, b) => a.span.from - b.span.from,
			)) {
				if (!piece.work) continue;
				build(piece, until);
				if (piece.work) break;
			}
			grove.keep(road, here, place, pines);
			bamboo.keep(place);
			plain.position.set(
				Math.round((place[0] - base.x) / 10) * 10,
				LAND,
				Math.round((place[1] - base.y) / 10) * 10,
			);
		},
		/** Has the scene's places count from another point of the world. */
		rebase(x: number, z: number) {
			base.set(x, z);
			for (const piece of pieces.values()) if (piece.laid) standing(piece);
			grove.stale();
			bamboo.stale();
			ponds.rebase();
		},
		/**
		 * The light then. `place` and `forward` are in the scene, where `camera` sees it from. Draws the sun's map of
		 * shadows, and what a pond's water throws back.
		 */
		light(
			day: Atmosphere,
			clock: number,
			place: Vector3,
			forward: Vector3,
			_outdoors: Atmosphere,
			camera: PerspectiveCamera,
		) {
			climate.set(day, clock);
			bamboo.light(day, pixelOf(renderer, camera));
			grove.light(day, clock, place, forward, shadows.casters);
			shrubs.light(day.season, camera);
			far.light(place);
			focus.copy(place).addScaledVector(forward, BEFORE);
			focus.y = 0;
			if (shadows.aim(day, focus, origin.set(base.x, 0, base.y)))
				shadows.draw();
			ponds.light(renderer, day, clock, camera, [
				plain,
				...[...pieces.values()].flatMap(({ laid }) => laid?.tufts ?? []),
			]);
		},
		/** All of it lies open to the sky at its sides: what falls is seen there, and kept off by `roofAt`. */
		coveredAt: (_s: number) => 0,
		roofAt: (s: number, keep: number, up: number) => roofAt(road, s, keep, up),
		/** Its walls throw no light of their own on one who walks by. */
		lightAt: (_s: number, _side: Side): [number, number, number] => [0, 0, 0],
		dispose() {
			dropAll();
			garden.dispose();
			grove.dispose();
			bamboo.dispose();
			shrubs.dispose();
			far.dispose();
			ponds.dispose();
			plain.geometry.dispose();
			caster.dispose();
			shadows.dispose();
		},
	};
}
