/** The stations along the line as the graphics card has them: each in one shape that goes by, lit by its own lamps, and what of it moves by itself. */
import {
	DataTexture,
	DataUtils,
	DoubleSide,
	FloatType,
	HalfFloatType,
	type IUniform,
	LinearFilter,
	Matrix4,
	Mesh,
	MeshBasicMaterial,
	RGBAFormat,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4,
} from "three";
import { board, built, frame } from "../../algorithms/house/pieces";
import {
	GROUND,
	heightAt,
	type Light,
	lightOf,
	shaped,
	type StationPlan,
} from "../../algorithms/station";
import type { Atmosphere } from "../../parts/climate/atmosphere";
import { builtFragment, builtVertex } from "../../parts/grounds/built";
import { LAMPS } from "../../parts/grounds/lamps";
import { panesFragment } from "../../parts/grounds/panes";
import {
	builtGeometry,
	type Going,
	goingGeometry,
} from "../../parts/grounds/shape";
import type { Over } from "../../parts/weather/precipitation";
import type { Route } from "./route";
import { borne, EDGE, RAILS, type Station, stationAt } from "./stations";
import { worksLight } from "./works-light";

/** The ground about a station as it is seen from above: a cell so wide along the line, and so deep; and so far out to its ends and behind it. */
const [CELL, DEEP] = [0.5, 0.25] as const;
const [ENDS, BEHIND, BEFORE] = [8, 24, 4] as const;
/** How bright it is under its lamps at night; and by day they are on too, under a roof. */
const BRIGHT = 3.6;
const BY_DAY = 0.16;

/** As in ../../parts/grounds/lying.ts, but for a ground that is longer than it is deep. */
const overhead = /* glsl */ `
uniform sampler2D uOverhead;
/** Its first corner, and how far it goes. */
uniform vec4 uOverheadAt;
vec2 groundUv(vec2 p) { return (p - uOverheadAt.xy) / uOverheadAt.zw; }
vec4 overheadAt(vec2 p) { return texture2D(uOverhead, groundUv(p)); }
float roofedAt(vec3 at) { return smoothstep(0.2, 0.45, overheadAt(at.xz).r - at.y); }
`;
/** Where a place of the scene is at the station, whose own heights count from the ground that its rails lie on. */
const PLACE = "vWorld - uStationAt";
const light = `uniform vec3 uStationAt;\n${worksLight}`;
const SHELTER = "overheadAt(at.xz).b * step(at.y + 0.25, overheadAt(at.xz).r)";

/** How high the highest thing is over each place of a station, and how far a place there lies under a roof. */
function overheadOf({ platforms, sheds, houses, crossings }: StationPlan) {
	const { x } = platforms[0]!;
	const [left, back] = [x[0] - ENDS, -BEHIND];
	const wide = Math.ceil((x[1] + ENDS - left) / CELL);
	const deep = Math.ceil((BEFORE - back) / DEEP);
	const high = new Float32Array(wide * deep);
	const raise = (
		[x0, x1]: readonly [number, number],
		[z0, z1]: readonly [number, number],
		at: (z: number) => number,
	) => {
		for (let r = 0; r < deep; r++) {
			const z = back + (r + 0.5) * DEEP;
			if (z < z0 || z > z1) continue;
			const y = at(z) - GROUND;
			for (let k = 0; k < wide; k++) {
				const own = left + (k + 0.5) * CELL;
				if (own > x0 && own < x1)
					high[r * wide + k] = Math.max(high[r * wide + k]!, y);
			}
		}
	};
	for (const { on, from, to, front, back, line } of sheds)
		raise(
			[from, to],
			[back, front],
			(z) => platforms[on]!.high + heightAt(line, z) + 0.15,
		);
	for (const { at, wide, deep, high } of houses)
		raise(
			[at[0] - wide / 2 - 0.4, at[0] + wide / 2 + 0.4],
			[at[2] - deep - 0.4, at[2] + 0.4],
			() => at[1] + high + 0.4,
		);
	for (const { kind, x, half, z, level } of crossings)
		if (kind !== "passage") raise([x - half, x + half], z, () => level + 2.6);
	const soft = blurred(
		blurred(
			high.map((y) => +(y > 0.3)),
			wide,
			deep,
		),
		wide,
		deep,
	);
	const data = new Uint16Array(wide * deep * 4);
	for (let i = 0; i < wide * deep; i++) {
		data[i * 4] = DataUtils.toHalfFloat(high[i]!);
		data[i * 4 + 2] = DataUtils.toHalfFloat(soft[i]!);
	}
	const map = new DataTexture(data, wide, deep, RGBAFormat, HalfFloatType);
	map.minFilter = map.magFilter = LinearFilter;
	map.needsUpdate = true;
	return { map, at: [left, back, wide * CELL, deep * DEEP] as const };
}
/** The mean of the cells about each of them. */
const blurred = (own: Float32Array, wide: number, deep: number) =>
	own.map((_, i) => {
		const [k, r] = [i % wide, Math.floor(i / wide)];
		let sum = 0;
		for (let b = -1; b <= 1; b++)
			for (let a = -1; a <= 1; a++) {
				const at = Math.min(deep - 1, Math.max(0, r + b)) * wide;
				sum += own[at + Math.min(wide - 1, Math.max(0, k + a))]!;
			}
		return sum / 9;
	});

const farFrom = ({ x, apart, more }: Light, at: number) =>
	Math.abs(at - Math.min(Math.max(at, x), x + apart * more));

type Shown = {
	station: Station;
	meshes: Mesh<any, ShaderMaterial>[];
	caster: Mesh;
	goes: Going;
	over: Over;
	own: ReturnType<typeof ownUniforms>;
};
const ownUniforms = () => ({
	uStationAt: { value: new Vector3() },
	uOverhead: { value: null as DataTexture | null },
	uOverheadAt: { value: new Vector4(0, 0, 1, 1) },
	uLampAt: { value: Array.from({ length: LAMPS }, () => new Vector4()) },
	uLampRow: { value: Array.from({ length: LAMPS }, () => new Vector2()) },
	uLampColour: { value: new Vector3() },
});

export function createStations(
	shared: Record<string, IUniform>,
	scene: Scene,
	casters: Scene,
) {
	/** No puddle lies on a platform, and nothing is thrown back by it but the sky. */
	const blank = new DataTexture(
		new Float32Array(4),
		1,
		1,
		RGBAFormat,
		FloatType,
	);
	blank.needsUpdate = true;
	const dry = {
		uPuddles: { value: 0 },
		uPuddled: { value: blank },
		uWetBack: { value: blank },
		uWetSeen: { value: new Matrix4() },
	};
	const looks = (own: ReturnType<typeof ownUniforms>) => {
		const uniforms = { ...shared, ...dry, ...own };
		return [
			new ShaderMaterial({
				uniforms,
				vertexShader: builtVertex,
				fragmentShader: builtFragment(light, overhead, SHELTER, PLACE),
			}),
			new ShaderMaterial({
				uniforms,
				vertexShader: builtVertex,
				fragmentShader: panesFragment(light, overhead, PLACE),
				transparent: true,
				depthWrite: false,
				side: DoubleSide,
			}),
		] as const;
	};
	/** (Kept, so that the programs are too while no station is near.) */
	const kept = looks(ownUniforms());
	const dark = new MeshBasicMaterial({ side: DoubleSide });
	const shown = new Map<number, Shown>();

	function show(station: Station): Shown {
		const { plan } = station;
		const { shape, panes, moves } = shaped(plan);
		const place = { x: 0, y: RAILS, z: EDGE, turn: 0 };
		const own = ownUniforms();
		const [solid, clear] = looks(own);
		const goes = goingGeometry(moves, { x: 0, z: EDGE, turn: 0, up: RAILS });
		const all = builtGeometry([
			{ shape, ...place },
			{ shape: borne(plan), ...place },
		]);
		const meshes = [
			new Mesh(all, solid),
			new Mesh(goes.geometry, solid),
			new Mesh(builtGeometry([{ shape: panes, ...place }]), clear),
		];
		for (const mesh of meshes) mesh.frustumCulled = false;
		meshes[2]!.renderOrder = 2;
		const caster = new Mesh(all, dark);
		caster.frustumCulled = false;
		const { map, at } = overheadOf(plan);
		own.uOverhead.value = map;
		own.uOverheadAt.value.set(...at);
		scene.add(...meshes);
		casters.add(caster);
		return {
			station,
			meshes,
			caster,
			goes,
			own,
			over: {
				map,
				from: [station.at + at[0], RAILS + GROUND, EDGE + at[1]],
				size: [at[2], at[3]],
			},
		};
	}
	function clear({ meshes, caster, own }: Shown) {
		caster.removeFromParent();
		for (const mesh of meshes) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
		own.uOverhead.value?.dispose();
	}
	function drop(at: number) {
		clear(shown.get(at)!);
		shown.delete(at);
	}
	/** The lamps nearest to the window: there may be more of them than are drawn. */
	function lit({ station, own }: Shown, x: number, { night }: Atmosphere) {
		const { asked, lights } = station.plan;
		const near = lights
			.toSorted((a, b) => farFrom(a, x) - farFrom(b, x))
			.slice(0, LAMPS);
		for (let k = 0; k < LAMPS; k++) {
			const it = near[k];
			own.uLampAt.value[k]!.set(
				it?.x ?? 0,
				(it?.y ?? 0) - GROUND,
				it?.z ?? 0,
				it?.far ?? 0,
			);
			own.uLampRow.value[k]!.set(it?.apart ?? 0, it?.more ?? 0);
		}
		if (asked.lamp === "none") return;
		const much = Math.min(1, Math.max(BY_DAY, (night - 0.15) / 0.5));
		own.uLampColour.value
			.set(...lightOf[asked.lamp].colour)
			.multiplyScalar(BRIGHT * much);
	}
	return {
		/** Before each picture from `distance` along the line: those within `reach` of it. */
		update(
			route: Route,
			distance: number,
			reach: number,
			light: Atmosphere,
			clock: number,
		) {
			const near = route
				.between(distance - reach, distance + reach)
				.filter(({ kind }) => kind === "station");
			for (const at of shown.keys())
				if (!near.some(({ start }) => start === at)) drop(at);
			for (const event of near)
				if (!shown.has(event.start))
					shown.set(event.start, show(stationAt(route, event)));
			for (const it of shown.values()) {
				const x = it.station.at - distance;
				for (const mesh of [...it.meshes, it.caster]) mesh.position.x = x;
				it.own.uStationAt.value.set(x, RAILS + GROUND, EDGE);
				lit(it, -x, light);
				it.goes.go(clock);
			}
		},
		/** What of them keeps the rain off, near the window. */
		over: (): Over | undefined => shown.values().next().value?.over,
		/** For the graphics card to make ready before the train comes to the first one. */
		samples() {
			const shape = built();
			board(shape, frame([0, -500, 0]), [0, 0, 0], [0.1, 0.1, 0.1], {
				stuff: "paint",
				tint: [0.5, 0.5, 0.5],
				seed: 1,
			});
			return kept.map((look) => {
				const mesh = new Mesh(
					builtGeometry([{ shape, x: 0, y: 0, z: 0, turn: 0 }]),
					look,
				);
				mesh.frustumCulled = false;
				return mesh;
			});
		},
		restart() {
			for (const at of shown.keys()) drop(at);
		},
		dispose() {
			for (const at of shown.keys()) drop(at);
			for (const look of kept) look.dispose();
			dark.dispose();
			blank.dispose();
		},
	};
}
