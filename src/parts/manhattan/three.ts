/** The island drawn with three.js: `createManhattan(bytes)` gives a group to put into a scene. Lights, sky and haze are the scene's own; a sky that writes no depth needs a `renderOrder` below -3. */
import {
	AlwaysDepth,
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	DataTexture,
	FloatType,
	Group,
	InstancedMesh,
	LessEqualDepth,
	LinearFilter,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	NearestFilter,
	PlaneGeometry,
	Quaternion,
	RGBAFormat,
	RGFormat,
	Vector2,
	Vector3,
	type Material,
} from "three";
import {
	bridgeNames,
	bridgeOf,
	bridges,
	buildingsOf,
	crowdOf,
	flatOf,
	groundAt,
	housesBeyond,
	laidOn,
	looksOf,
	platesOf,
	quaysOf,
	readCity,
	tanksOf,
	treesOf,
	type City,
	type CityLook,
	type Mesh as Shape,
} from "../../algorithms/manhattan";
import { glassColours, metals, wallColours } from "./colours";
import {
	bridgeGlsl,
	buildingGlsl,
	crowdGlsl,
	landGlsl,
	waterGlsl,
} from "./glsl";

/** How high the land on the other shores lies: lower than any ground of the island's own. */
const FAR_LAND = 0.5;

function geometryOf({ position, normal, uv, index, extra }: Shape) {
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	// (A hundredth is close enough for a direction, and takes a quarter of the room.)
	const ways = new Int8Array(normal.length);
	for (let i = 0; i < ways.length; i++) ways[i] = Math.round(normal[i]! * 127);
	geometry.setAttribute("normal", new BufferAttribute(ways, 3, true));
	if (uv) geometry.setAttribute("bays", new BufferAttribute(uv, 2));
	for (const [name, { size, data }] of Object.entries(extra))
		geometry.setAttribute(name, new BufferAttribute(data, size));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** Three dots a building: its wall, its glass, and how its windows are cut. */
const WIDE = 1023;
function looksTexture(looks: CityLook[]) {
	const across = WIDE / 3;
	const data = new Uint8Array(WIDE * Math.ceil(looks.length / across) * 4);
	looks.forEach(({ wall, glass, wide, from, to, seed }, i) => {
		const tints = wallColours[wall];
		// (The one number tells more than one thing apart by its later digits.)
		const tint = tints[Math.floor(((seed * 97) % 1) * tints.length)]!;
		const shade = 0.9 + 0.2 * ((seed * 13) % 1);
		const at = i * 12;
		const put = (from: number, own: number[]) =>
			own.forEach(
				(v, k) => (data[at + from + k] = Math.round(Math.min(1, v) * 255)),
			);
		put(0, [...tint.map((v) => v * shade), metals.includes(wall) ? 1 : 0]);
		put(4, [...glassColours[glass], seed]);
		put(8, [wide, from, to, 1]);
	});
	const texture = new DataTexture(
		data,
		WIDE,
		Math.ceil(looks.length / across),
		RGBAFormat,
	);
	texture.minFilter = texture.magFilter = NearestFilter;
	texture.needsUpdate = true;
	return texture;
}
/** How high the houses stand round about a place, and how high its ground lies. */
function crowdTexture(city: City) {
	const { x, z, metres, across, along, height } = crowdOf(city);
	const data = new Float32Array(across * along * 2);
	for (let k = 0; k < along; k++)
		for (let i = 0; i < across; i++) {
			const at = k * across + i;
			data[at * 2] = height[at]!;
			data[at * 2 + 1] = groundAt(
				city.relief,
				x + (i + 0.5) * metres,
				z + (k + 0.5) * metres,
			);
		}
	const texture = new DataTexture(data, across, along, RGFormat, FloatType);
	texture.minFilter = texture.magFilter = LinearFilter;
	texture.needsUpdate = true;
	return {
		texture,
		from: new Vector2(x, z),
		size: new Vector2(across * metres, along * metres),
	};
}

type Uniforms = Record<string, { value: unknown }>;
type Glsl = { vertex?: string; vary?: string; colour: string; normal?: string };
/** A plain material that finds its colour, and how open it lies to the sky, by formula. */
function material(
	own: ConstructorParameters<typeof MeshStandardMaterial>[0],
	uniforms: Uniforms,
	{ vertex = "", vary = "", colour, normal = "" }: Glsl,
) {
	const made = new MeshStandardMaterial(own);
	made.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		const common = `#include <common>\nvarying vec3 vPlace;\n${vary}`;
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `${common}\n${vertex.split("//main")[0]}`)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
#ifdef USE_INSTANCING
	vPlace = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
#else
	vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
#endif
${vertex.split("//main")[1] ?? ""}`,
			);
		const [head, main] = colour.split("//main") as [string, string];
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `${common}\n${head}`)
			.replace("#include <color_fragment>", main)
			.replace(
				"#include <roughnessmap_fragment>",
				"float roughnessFactor = own_rough;",
			)
			.replace(
				"#include <metalnessmap_fragment>",
				"float metalnessFactor = own_metal;",
			)
			.replace(
				"#include <normal_fragment_maps>",
				`#include <normal_fragment_maps>\n${normal}`,
			)
			.replace(
				"#include <lights_fragment_end>",
				`#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= own_open;
reflectedLight.indirectSpecular *= own_open;`,
			);
	};
	// (Else three.js takes them all for one and the same.)
	made.customProgramCacheKey = () => vertex + colour + normal;
	return made;
}

/** Rings of corners one above the other, from a point or a flat end to another, its light as of something round. */
function turned(
	around: number,
	rings: readonly (readonly [radius: number, high: number])[],
	soft: number,
) {
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	rings.forEach(([r, y], k) => {
		const [below, above] = [
			rings[k - 1] ?? rings[k]!,
			rings[k + 1] ?? rings[k]!,
		];
		// How far the side leans up here.
		const lean = (below[0] - above[0]) / (Math.abs(above[1] - below[1]) || 1);
		for (let i = 0; i < around; i++) {
			const turn = ((i + (k % 2) * 0.5 * soft) / around) * Math.PI * 2;
			const [x, z] = [Math.sin(turn), Math.cos(turn)];
			const long = Math.hypot(1, lean);
			position.push(x * r, y, z * r);
			normal.push(x / long, lean / long, z / long);
			if (!k) continue;
			const [a, b] = [
				(k - 1) * around + i,
				(k - 1) * around + ((i + 1) % around),
			];
			index.push(a, b, b + around, a, b + around, a + around);
		}
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(Float32Array.from(position), 3),
	);
	geometry.setAttribute(
		"normal",
		new BufferAttribute(Float32Array.from(normal), 3),
	);
	geometry.setIndex(index);
	return geometry;
}
/** One metre high and wide. */
const crown = () =>
	turned(
		6,
		[
			[0.12, 0.12],
			[0.46, 0.5],
			[0.34, 0.84],
			[0.02, 1],
		],
		1,
	);
/** On its legs, with its pointed hat: a metre wide. */
const tank = () =>
	turned(
		8,
		[
			[0.36, 0],
			[0.36, 0.5],
			[0.5, 0.52],
			[0.5, 1.5],
			[0.56, 1.52],
			[0.02, 1.95],
		],
		0,
	);

type Stand = {
	x: number;
	y: number;
	z: number;
	turn: number;
	size: readonly [number, number, number];
};
/** One shape in many places, in stretches along the island, so that those out of sight are left out. */
function many(
	shape: BufferGeometry,
	own: Material,
	all: Stand[],
	stretch = 1500,
) {
	const matrix = new Matrix4();
	const [at, turn, size] = [new Vector3(), new Quaternion(), new Vector3()];
	const up = new Vector3(0, 1, 0);
	return [...Map.groupBy(all, ({ z }) => Math.floor(z / stretch)).values()].map(
		(some) => {
			const mesh = new InstancedMesh(shape, own, some.length);
			some.forEach((one, i) => {
				at.set(one.x, one.y, one.z);
				turn.setFromAxisAngle(up, one.turn);
				mesh.setMatrixAt(i, matrix.compose(at, turn, size.set(...one.size)));
			});
			mesh.castShadow = mesh.receiveShadow = true;
			mesh.computeBoundingSphere();
			return mesh;
		},
	);
}

export type Manhattan = {
	group: Group;
	city: City;
	/** How high one stands at a place: on the ground, or on the water. */
	groundAt: (x: number, z: number) => number;
	dispose: () => void;
};

/** The island's file, 4 MB. (A bundler finds it by this very line.) */
export const cityFile = new URL(
	"./assets/manhattan.bin?no-inline",
	import.meta.url,
);
/** `bytes` are those of `cityFile`. */
export function createManhattan(bytes: Uint8Array, seed = 1): Manhattan {
	const city = readCity(bytes);
	const looks = looksOf(city, seed);
	const group = new Group();
	const crowd = crowdTexture(city);
	const lookMap = looksTexture(looks);
	const shared: Uniforms = {
		uCrowd: { value: crowd.texture },
		uCrowdFrom: { value: crowd.from },
		uCrowdSize: { value: crowd.size },
	};
	const put = (shape: Shape, own: Material, casts = false) => {
		const mesh = new Mesh(geometryOf(shape), own);
		mesh.castShadow = casts;
		mesh.receiveShadow = true;
		mesh.matrixAutoUpdate = false;
		group.add(mesh);
		return mesh;
	};

	const houses = material(
		{},
		{ ...shared, uLooks: { value: lookMap } },
		{ ...buildingGlsl(WIDE), colour: crowdGlsl + buildingGlsl(WIDE).colour },
	);
	for (const shape of buildingsOf(city, looks)) put(shape, houses, true);

	// What lies on the ground lies in the same plane as it: each is drawn a little nearer than what it lies on.
	const lands = [
		["shores", [0.5, 0.49, 0.47], 0.95],
		["parks", [0.33, 0.37, 0.25], 1],
		["waters", [0.2, 0.26, 0.27], 0.12],
		["roads", [0.3, 0.3, 0.31], 0.9],
	] as const;
	const made = lands.map(([name, colour, rough], i) => {
		const own = material(
			{
				color: new Color().setRGB(colour[0], colour[1], colour[2], "srgb"),
				polygonOffset: i > 0,
				polygonOffsetFactor: -i,
				polygonOffsetUnits: -i * 4,
			},
			shared,
			{ colour: crowdGlsl + landGlsl(name, rough) },
		);
		put(laidOn(city.relief, city[name]), own).renderOrder = i;
		return own;
	});
	put(quaysOf(city.relief, city.shores), made[0]!);
	// The sea, the land beyond and its waters lie too near one another to be told apart from far away. Nothing is under them: they are drawn first, each over the last.
	const river = (over: boolean) =>
		material(
			{
				color: new Color().setRGB(0.2, 0.27, 0.29, "srgb"),
				depthFunc: over ? AlwaysDepth : LessEqualDepth,
			},
			{},
			waterGlsl,
		);
	const water = new Mesh(
		new PlaneGeometry(500e3, 500e3).rotateX(-Math.PI / 2),
		river(false),
	);
	water.receiveShadow = true;
	water.renderOrder = -3;
	group.add(water);
	put(
		flatOf(city.beyond, FAR_LAND),
		material(
			{
				color: new Color().setRGB(0.36, 0.37, 0.34, "srgb"),
				depthFunc: AlwaysDepth,
			},
			{},
			{ colour: landGlsl("beyond", 1) },
		),
	).renderOrder = -2;
	put(flatOf(city.inlets, FAR_LAND), river(true)).renderOrder = -1;

	const ground = (x: number, z: number) => groundAt(city.relief, x, z);
	const steel = material({}, {}, { ...bridgeGlsl });
	for (const name of bridgeNames)
		put(bridgeOf(bridges[name], ground), steel, true);
	put(
		platesOf(city.relief, city.decks, 8),
		material(
			{ color: new Color().setRGB(0.36, 0.36, 0.36, "srgb") },
			{},
			{ colour: landGlsl("decks", 0.9) },
		),
		true,
	);

	const leaves = material({}, shared, {
		colour: crowdGlsl + landGlsl("leaves", 1),
	});
	const wood = material(
		{ color: new Color().setRGB(0.36, 0.29, 0.25, "srgb") },
		{},
		{ colour: landGlsl("wood", 0.9) },
	);
	const towns = material(
		{ color: new Color().setRGB(0.46, 0.42, 0.39, "srgb") },
		{},
		{
			vary: "flat varying float vLot;",
			// (Each has a number of its own, by where it stands.)
			vertex: `//main
	vLot = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 4375.85453);`,
			colour: landGlsl("towns", 0.9),
		},
	);
	// (Its foot is at 0, and it has no underside.)
	const box = new BoxGeometry().translate(0, 0.5, 0);
	box.setIndex([...box.index!.array].filter((_, i) => i < 18 || i >= 24));
	group.add(
		...many(
			crown(),
			leaves,
			treesOf(city, seed).map(({ x, z, high, seed: lot }) => {
				const wide = high * (0.95 + 0.45 * ((lot * 7) % 1));
				return {
					x,
					y: ground(x, z) - 1,
					z,
					turn: lot * 40,
					size: [wide, high, wide],
				};
			}),
		),
		...many(
			tank(),
			wood,
			tanksOf(city, seed).map(({ x, y, z, wide }) => ({
				x,
				y,
				z,
				turn: 0,
				size: [wide, wide, wide],
			})),
		),
		...many(
			box,
			towns,
			housesBeyond(city, seed).map(({ x, z, turn, wide, deep, high }) => ({
				x,
				y: FAR_LAND - 1,
				z,
				turn,
				size: [wide, high, deep],
			})),
			3000,
		),
	);

	return {
		group,
		city,
		groundAt: ground,
		dispose() {
			group.traverse((own) => {
				if (!(own instanceof Mesh)) return;
				own.geometry.dispose();
				(own.material as Material).dispose();
				if (own instanceof InstancedMesh) own.dispose();
			});
			crowd.texture.dispose();
			lookMap.dispose();
		},
	};
}
