/** One room of the house, handed to the graphics card: its shapes, their looks, and what its light is worked out in. */
import {
	BufferAttribute,
	BufferGeometry,
	CustomBlending,
	Data3DTexture,
	DoubleSide,
	FrontSide,
	Group,
	InstancedBufferAttribute,
	InstancedMesh,
	LinearFilter,
	LinearMipmapLinearFilter,
	Matrix4,
	Mesh,
	OneFactor,
	OneMinusSrcAlphaFactor,
	PlaneGeometry,
	ShaderMaterial,
	SphereGeometry,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
} from "three";
import { stuffOf } from "../../../parts/household/kinds";
import type { Heap } from "../../../parts/household/pile";
import { CELLS, type Built } from "./build";
import { createGlowMaker, type Glow } from "./glow";
import { waysOf, type RoomPlan } from "./house";
import { MM } from "./kinds";
import type { Season } from "./layout";
import { keysOf, openingsOf, type Key } from "./lights";
import { casterLook, createMaps, mapped, type Mapped, type Maps } from "./maps";
import { PANES } from "./rays-glsl";
import {
	blankFragment,
	casterFragment,
	depthVertex,
	dropFragment,
	dropVertex,
	outsideFragment,
	outsideVertex,
	roomFragment,
	roomVertex,
	steamFragment,
	steamVertex,
} from "./room-glsl";

export type Uniforms = Record<string, { value: unknown }>;
export type Raised = {
	plan: RoomPlan;
	season: Season;
	group: Group;
	/** What throws the sun's shadows. */
	caster: Mesh;
	keys: readonly Key[];
	uniforms: Uniforms;
	mapped: Mapped;
	glow: Glow;
	/** What shuts the way out. */
	end: Mesh;
	/** The light that its glow is worked out for, and where the sun stands in it. */
	lit?: string;
	sun?: string;
	dispose(): void;
};

/** Whether one goes through that opening, `x` metres off the middle, and sees out of it with one's own eyes. */
const isWay = ({ out, into }: RoomPlan, x: number, end: boolean) =>
	Math.abs(x) < ((end ? out : into).doorway.wide / 2) * MM;
const tones = (name: Parameters<typeof stuffOf>[0]) =>
	new Vector3(...stuffOf(name).colour.map((c) => (c / 255) ** 2.2));
function geometryOf({ position, normal, on, index }: Heap) {
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("aNormal", new BufferAttribute(normal, 4, true));
	geometry.setAttribute("aOn", new BufferAttribute(on, 4));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** The cells of a room, of which each tells how full it is and of what tone. */
function cellsOf({ cells }: Built) {
	const texture = new Data3DTexture(cells as Uint8Array<ArrayBuffer>, ...CELLS);
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	texture.generateMipmaps = true;
	texture.needsUpdate = true;
	return texture;
}
type Openings = ReturnType<typeof openingsOf>;
/** What a room's shaders are told of it and of no other. */
function ownOf(
	plan: RoomPlan,
	built: Built,
	openings: Openings,
	keys: readonly Key[],
	cells: Data3DTexture,
	maps: Maps,
): Uniforms {
	const { layout, mirrored, place } = plan;
	const four = <T>(of: (opening: Openings[number]) => T, none: T) =>
		Array.from({ length: PANES }, (_, i) =>
			openings[i] ? of(openings[i]!) : none,
		);
	const zero = new Vector3();
	return {
		uEye: { value: new Vector3() },
		uCells: { value: cells },
		uBoxLow: { value: new Vector3(...built.box.low) },
		uBoxSize: { value: new Vector3(...built.box.size) },
		uWallTone: { value: tones(layout.wall) },
		uFloorTone: { value: tones(layout.floor) },
		uOpen: { value: layout.open ? 1 : 0 },
		uTurn: {
			value: new Vector2(-Math.sin(place.heading), Math.cos(place.heading)),
		},
		uKeyAt: { value: keys.map(({ at, much }) => new Vector4(...at, much)) },
		uKeyTo: {
			value: keys.map(({ into, much }) => new Vector4(...into, much * 0.35)),
		},
		uKeyMap: { value: [] },
		uMaps: { value: maps.texture },
		uLampAt: {
			value: new Vector4(
				(mirrored ? -1 : 1) * layout.lamp.at[0] * MM,
				layout.lamp.at[2] * MM,
				-layout.lamp.at[1] * MM,
				(layout.lamp.wide / 2) * MM,
			),
		},
		uLampMap: { value: new Matrix4() },
		uLampRound: { value: layout.lamp.shines === "round" ? 1 : 0 },
		uPaneAt: { value: four(({ at }) => new Vector3(...at), zero) },
		uPaneU: { value: four(({ u }) => new Vector3(...u), zero) },
		uPaneV: { value: four(({ v }) => new Vector3(...v), zero) },
		uPaneIs: {
			value: four(
				({ bars, clear }) => new Vector4(bars, clear, 0, 1),
				new Vector4(),
			),
		},
		uWays: {
			value: waysOf(plan).map((way) => new Vector4(...way)),
		},
		uDay: { value: new Vector3() },
		uLamp: { value: new Vector3() },
		uSun: { value: new Vector3() },
		uSunAt: { value: new Vector3(0, 1, 0) },
		uFalls: { value: new Vector3() },
		// (What is left in a dish does not wait for the morning.)
		...(!layout.open && { uDew: { value: 1 } }),
	};
}
/** All that a room may be drawn with. (What it has no use for costs the card nothing.) */
function looksOf(uniforms: Uniforms) {
	const look = {
		uniforms,
		vertexShader: roomVertex,
		fragmentShader: roomFragment,
	};
	const outside = {
		uniforms,
		vertexShader: outsideVertex,
		fragmentShader: outsideFragment,
		side: DoubleSide,
	};
	return {
		/** Seen from the front only, from both sides, and seen through. */
		plain: new ShaderMaterial(look),
		both: new ShaderMaterial({ ...look, side: DoubleSide }),
		clear: new ShaderMaterial({
			...look,
			defines: { CLEAR: 1 },
			side: DoubleSide,
			transparent: true,
			depthWrite: false,
			blending: CustomBlending,
			blendSrc: OneFactor,
			blendDst: OneMinusSrcAlphaFactor,
		}),
		/** What lies behind the windows, and what stands behind the garden's fences: that is painted on the air there. */
		out: new ShaderMaterial(outside),
		hedge: new ShaderMaterial({
			...outside,
			defines: { HEDGE: 1 },
			transparent: true,
			depthWrite: false,
		}),
		/** The end of the way out, as long as nothing is there beyond it. */
		blank: new ShaderMaterial({ ...outside, fragmentShader: blankFragment }),
		drop: new ShaderMaterial({
			uniforms,
			vertexShader: dropVertex,
			fragmentShader: dropFragment,
		}),
		steam: new ShaderMaterial({
			uniforms,
			vertexShader: steamVertex,
			fragmentShader: steamFragment,
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
		}),
	};
}
type Looks = ReturnType<typeof looksOf>;
/** The outside behind an opening, a little out of the wall. */
function behind({ at, u, v, into }: Openings[number]) {
	const [a, b, c, d] = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	].map(([p, q]) =>
		[0, 1, 2].map((k) => at[k]! + p! * u[k]! + q! * v[k]! - into[k]! * 3.2),
	);
	const pane = new BufferGeometry();
	pane.setAttribute(
		"position",
		new BufferAttribute(Float32Array.from([a!, b!, c!, a!, c!, d!].flat()), 3),
	);
	return pane;
}
/** Where the hedges stand, behind the fences to either side. */
function hedgesOf({ box: { low, size } }: Built) {
	const [near, far] = [low[2] + size[2], low[2]];
	const walls = [low[0] - 3, low[0] + size[0] + 3].flatMap((x) =>
		[
			[near, 0],
			[far, 0],
			[far, 1],
			[near, 0],
			[far, 1],
			[near, 1],
		].flatMap(([z, up]) => [x, low[1] + up! * 170, z!]),
	);
	const shape = new BufferGeometry();
	shape.setAttribute(
		"position",
		new BufferAttribute(Float32Array.from(walls), 3),
	);
	return shape;
}

/** Hands rooms to the graphics card, with what they share there: `shared` is what all of their shaders are told. */
export function createRaiser(renderer: WebGLRenderer, shared: Uniforms) {
	const glows = createGlowMaker(renderer);
	const veil = new PlaneGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
	const caster = casterLook(shared);
	/** Draws nothing but how far off things are. */
	const depth = (side: typeof DoubleSide | typeof FrontSide) =>
		new ShaderMaterial({
			uniforms: shared,
			vertexShader: depthVertex,
			fragmentShader: casterFragment,
			colorWrite: false,
			side,
			// (A card may not find quite the same place twice.)
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 4,
		});
	const depths = { both: depth(DoubleSide), front: depth(FrontSide) };
	/**
	 * One thing of each look, never seen: the card makes ready with the first room what any later one needs, and
	 * keeps it though no such room stands. (With the last thing that is drawn with it, a program is gone, and all
	 * would stand still while it is made anew.)
	 */
	const samples = new Group();
	samples.visible = false;
	/** (three.js makes another program where the corners have a `normal`, as these have not.) */
	const bare = new BufferGeometry();
	bare.setAttribute("position", veil.getAttribute("position"));
	bare.setIndex(veil.getIndex());
	/** What the samples are told: always of the room that was raised last, for that one is there. */
	const told: Uniforms = {};
	function keepLooks(uniforms: Uniforms) {
		for (const [name, { value }] of Object.entries(uniforms))
			(told[name] ??= shared[name] ?? { value }).value = value;
		if (samples.children.length) return;
		const { drop, steam, blank, ...others } = looksOf(told);
		for (const look of Object.values(others)) samples.add(new Mesh(bare, look));
		samples.add(new Mesh(veil, blank));
		for (const look of [drop, steam])
			samples.add(new InstancedMesh(veil, look, 1));
	}

	/** Drops and steam: one shape at many places. */
	function strewn(plan: RoomPlan, built: Built, looks: Looks) {
		const { layout, mirrored } = plan;
		const many: InstancedMesh[] = [];
		const instances = (
			geometry: BufferGeometry,
			material: ShaderMaterial,
			places: readonly (readonly [number, number, number])[],
			size: (i: number) => number,
			order: number,
		) => {
			const mesh = new InstancedMesh(geometry, material, places.length);
			const put = new Matrix4();
			places.forEach((place, i) =>
				mesh.setMatrixAt(
					i,
					put.makeScale(size(i), size(i), size(i)).setPosition(...place),
				),
			);
			mesh.renderOrder = order;
			many.push(mesh);
		};
		if (built.drops.length) {
			const drop = new SphereGeometry(1, 20, 14);
			drop.setAttribute(
				"aLeaf",
				new InstancedBufferAttribute(
					Float32Array.from(built.drops.flatMap(({ leaf }) => leaf)),
					4,
				),
			);
			instances(
				drop,
				looks.drop,
				built.drops.map(({ at }) => at),
				(i) => 0.05 + 0.035 * ((i * 0.618) % 1),
				5,
			);
		}
		if (layout.steam.length)
			instances(
				veil,
				looks.steam,
				layout.steam.map(([x, y, z]) => [
					(mirrored ? -1 : 1) * x * MM,
					z * MM,
					-y * MM,
				]),
				() => 1,
				20,
			);
		return many;
	}

	return {
		samples,
		raise(plan: RoomPlan, season: Season, built: Built): Raised {
			const { layout, mirrored } = plan;
			const openings = openingsOf(plan);
			const keys = keysOf(plan, openings);
			const cells = cellsOf(built);
			const maps = createMaps(renderer);
			const uniforms: Uniforms = {
				...shared,
				...ownOf(plan, built, openings, keys, cells, maps),
			};
			const glow = glows.of(uniforms);
			const looks = looksOf(uniforms);
			const { plain, both } = looks;
			const shapes = {
				shell: geometryOf(built.shell),
				ends: geometryOf(built.ends),
				things: geometryOf(built.things),
				clear: geometryOf(built.clear),
			};
			const geometries: BufferGeometry[] = Object.values(shapes);
			const room = new Group();
			const add = <M extends Mesh>(mesh: M, order: number) => {
				mesh.frustumCulled = false;
				mesh.renderOrder = order;
				room.add(mesh);
				return mesh;
			};
			// How far off everything is comes first: then no place of the picture is worked out twice.
			for (const [geometry, look] of [
				[shapes.things, both],
				[shapes.ends, plain],
				[shapes.shell, plain],
			] as const) {
				add(new Mesh(geometry, look === both ? depths.both : depths.front), 0);
				add(new Mesh(geometry, look), 1);
			}
			if (built.clear.index.length)
				add(new Mesh(shapes.clear, looks.clear), 12);
			for (const opening of layout.open ? [] : openings) {
				const { at, into } = opening;
				// (Of a door that leads out one sees the garden itself.)
				if (!into[0] && isWay(plan, at[0], into[2] > 0)) continue;
				const pane = behind(opening);
				geometries.push(pane);
				add(new Mesh(pane, looks.out), 4);
			}
			if (layout.open) {
				const hedges = hedgesOf(built);
				geometries.push(hedges);
				add(new Mesh(hedges, looks.hedge), 10);
			}
			const last = plan.out.steps.at(-1)!;
			const { wide, high } = plan.out.doorway;
			const shut = new PlaneGeometry(wide * MM, high * MM);
			const side = mirrored ? -1 : 1;
			shut.rotateY(-side * last.turn);
			shut.translate(side * last.x * MM, (high / 2) * MM, -last.y * MM);
			geometries.push(shut);
			const end = add(new Mesh(shut, looks.blank), 4);
			const many = strewn(plan, built, looks);
			for (const mesh of many) {
				add(mesh, mesh.renderOrder);
				if (mesh.geometry !== veil) geometries.push(mesh.geometry);
			}
			const throwing = (geometry: BufferGeometry) => {
				const mesh = new Mesh(geometry, caster);
				mesh.frustumCulled = false;
				return mesh;
			};
			const views = mapped(renderer, maps, plan, keys, [
				throwing(shapes.things),
				throwing(shapes.ends),
			]);
			uniforms.uKeyMap!.value = views.keys;
			uniforms.uLampMap!.value = views.lamp;
			keepLooks(uniforms);
			return {
				plan,
				season,
				group: room,
				caster: throwing(shapes.things),
				keys,
				uniforms,
				mapped: views,
				glow,
				end,
				dispose() {
					for (const geometry of geometries) geometry.dispose();
					for (const look of Object.values(looks)) look.dispose();
					for (const mesh of many) mesh.dispose();
					cells.dispose();
					maps.dispose();
					glow.dispose();
				},
			};
		},
		dispose() {
			glows.dispose();
			for (const one of [veil, bare, caster]) one.dispose();
			for (const look of Object.values(depths)) look.dispose();
			for (const sample of samples.children as Mesh[]) {
				(sample.material as ShaderMaterial).dispose();
				if (sample instanceof InstancedMesh) sample.dispose();
			}
		},
	};
}
export type Raiser = ReturnType<typeof createRaiser>;
