/** What spells are drawn with. Each of these puts something into the picture, and says how it is at any moment. */
import {
	AddEquation,
	BackSide,
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	CustomBlending,
	DoubleSide,
	DstColorFactor,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	type IUniform,
	Mesh,
	OneFactor,
	OneMinusSrcAlphaFactor,
	PlaneGeometry,
	ShaderMaterial,
	Vector3,
	Vector4,
} from "three";
import { randomOf } from "../../algorithms/random";
import { add, scale, sub, unit, type V } from "../../algorithms/vector";
import type { Shine } from "../../parts/shine";
import {
	boxVertex,
	cloudFragment,
	nowGlsl,
	onGround,
	visionNoise,
} from "./glsl";

/** How far a spell is. */
export type Now = {
	second: number;
	/** Whether anything is left to be seen. */
	there: boolean;
	/** How far it has gathered, and flown, 0 to 1; held up at nothing, it goes back to 0. */
	gather: number;
	fly: number;
	/** Seconds since it landed. */
	after: number;
	at: V;
};
/** Two corners of a box, or nothing if there is nothing in it now. */
export type Room = readonly [low: V, high: V] | undefined;

/** Light that comes on top of what is behind it, and what stands before that: both at once, by how much it covers. */
export const over = {
	blending: CustomBlending,
	blendEquation: AddEquation,
	blendSrc: OneFactor,
	blendDst: OneMinusSrcAlphaFactor,
	transparent: true,
	depthWrite: false,
} as const;
/** Has what is there so many times more light, or by its alpha less. */
const lighter = { ...over, blendSrc: DstColorFactor };

/** How finely the ground is followed that this lies on, in metres. */
const FIELD = 0.2;
/** Metres round it that its light is seen on the ground. */
const SHINES_OVER = 2.7;
/** In which order it is drawn: what lies on the ground first, and what flies about last. */
export const order = { stain: 20, glow: 21, solid: 22, cloud: 23, bits: 24 };

/** All round a place. */
export const round = (at: V, r: number, up = r): Room => [
	add(at, [r, r, r], -1),
	add(at, [r, up, r]),
];
/** On the ground round a place, and so high. */
export const standing = ([x, y, z]: V, r: number, high: number): Room => [
	[x - r, y, z - r],
	[x + r, y + high, z + r],
];

/**
 * A piece of the ground round a place, that lies on it as it goes up and down. At a step, as at the edge of a flat
 * stone, it stays as high as that is until it is past it: else the light on the stone would end in corners.
 */
function sheet(
	ground: (x: number, z: number) => number,
	[x, , z]: V,
	wide: number,
) {
	const fields = Math.ceil(wide / FIELD);
	const [field, along] = [wide / fields, fields + 3];
	const [left, back] = [x - wide / 2, z - wide / 2];
	/** How high the ground is at each of its corners, and at one more on every side. */
	const highs = Array.from({ length: along ** 2 }, (_, k) =>
		ground(
			left + ((k % along) - 1) * field,
			back + (Math.floor(k / along) - 1) * field,
		),
	);
	const flat = new PlaneGeometry(wide, wide, fields, fields);
	flat.rotateX(-Math.PI / 2);
	const position = flat.getAttribute("position");
	for (let i = 0; i < position.count; i++) {
		const [m, n] = [i % (fields + 1), Math.floor(i / (fields + 1))];
		const high = Math.max(
			...[n, n + 1, n + 2].flatMap((row) =>
				highs.slice(row * along + m, row * along + m + 3),
			),
		);
		position.setXYZ(i, left + m * field, high + 0.002, back + n * field);
	}
	return flat;
}
/** Round a place, and so far back along the way that it came. */
export function along(at: V, way: V, r: number, back: number): Room {
	const tail = add(at, way, -back);
	const end = (by: number): V => {
		const [x, y, z] = at.map((v, i) =>
			by < 0 ? Math.min(v, tail[i]!) + by : Math.max(v, tail[i]!) + by,
		);
		return [x!, y!, z!];
	};
	return [end(-r), end(r)];
}

export type Bits = {
	many: number;
	/** Seconds since they flew off; none if they have not. */
	since(now: Now): number;
	from: V;
	/** How far round that they begin, in metres. */
	spread?: number;
	/** Metres a second, to all sides and up, at the most; and how fast they fall. */
	aside: number;
	up: number;
	falls: number;
	/** Metres across, and seconds that they are seen for. */
	wide: number;
	lasts: number;
	colour: V;
	/** Whether they give light, 1, or only have a colour, 0. */
	glows?: number;
};

export type Tools<A> = ReturnType<typeof createTools<A>>;
export function createTools<A>(
	object: Group,
	given: {
		asked: A;
		size: number;
		from: V;
		to: V;
		into: V | undefined;
		/** It is cast at nothing: `to` is where it is held up. */
		held: boolean;
		ground: (x: number, z: number) => number;
		sky: V;
		seed: number;
	},
) {
	const { size, from, to, ground, sky, seed } = given;
	// (What is held up points up.)
	const way: V = given.held ? [0, 1, 0] : unit(sub(to, from));
	const foot: V = [to[0], ground(to[0], to[2]), to[2]];
	const into = given.into ?? foot;
	// (It stands where it lands: whoever lights it apart goes by where that is.)
	const solid = new Group();
	solid.position.set(...foot);
	object.add(solid);
	const v3 = (v: V) => ({ value: new Vector3(...v) });
	const shared = {
		uSecond: { value: 0 },
		uGather: { value: 0 },
		uFly: { value: 0 },
		uAfter: { value: 0 },
		uAt: v3(from),
		uTo: v3(to),
		uWay: v3(way),
		uFoot: v3(foot),
		uInto: v3(into),
		uSky: v3(sky),
		uSize: { value: size },
	};
	const every: ((now: Now) => void)[] = [];
	const gone: { dispose(): void }[] = [];
	const chance = randomOf(seed, 77);
	let lit = (now: Now): Shine => ({ at: now.at, colour: [0, 0, 0], dark: 0 });

	/** Shapes of its own, with shaders of their own that know how far it is. `shown`: whether it is to be seen now. */
	function mesh(
		geometry: BufferGeometry,
		{
			uniforms = {},
			vertex,
			fragment,
			at,
			more = {},
			shown,
		}: {
			uniforms?: Record<string, IUniform>;
			vertex: string;
			fragment: string;
			at: number;
			more?: ConstructorParameters<typeof ShaderMaterial>[0];
			shown(now: Now): boolean;
		},
	) {
		const material = new ShaderMaterial({
			uniforms: { ...shared, ...uniforms },
			vertexShader: vertex,
			fragmentShader: fragment,
			...over,
			...more,
		});
		const own = new Mesh(geometry, material);
		// (Its shaders put it elsewhere than its corners are.)
		own.frustumCulled = false;
		own.renderOrder = at;
		object.add(own);
		gone.push(geometry, material);
		every.push((now) => {
			own.visible = now.there && shown(now);
		});
		return own;
	}

	/** A box that is as large as what goes on in it, which `fragment` makes up. */
	function boxed(fragment: string, room: (now: Now) => Room, at: number) {
		const [uLow, uHigh] = [v3(from), v3(from)];
		const own = mesh(new BoxGeometry(1, 1, 1), {
			uniforms: { uLow, uHigh },
			vertex: boxVertex,
			fragment,
			at,
			// (Its far side is there even for an eye that is in it.)
			more: { side: BackSide },
			shown: (now) => room(now) !== undefined,
		});
		every.push((now) => {
			const [low, high] = room(now) ?? [from, from];
			uLow.value.set(...low);
			uHigh.value.set(...high);
			own.position.copy(uLow.value).add(uHigh.value).multiplyScalar(0.5);
			own.scale.copy(uHigh.value).sub(uLow.value);
		});
	}

	const groundVertex = /* glsl */ `
varying vec3 vPlace;
${onGround}
void main() {
	vPlace = position;
	gl_Position = onGround(position);
}
`;

	// What it gives of light falls on the ground: as much more of what is seen there.
	const uGives = { value: new Vector4() };
	const uFrom = v3(from);
	const middle = scale(add(from, to), 0.5);
	const long = Math.hypot(to[0] - from[0], to[2] - from[2]) + 2 * SHINES_OVER;
	mesh(sheet(ground, middle, long), {
		uniforms: { uGives, uLamp: uFrom },
		vertex: groundVertex,
		fragment: /* glsl */ `
varying vec3 vPlace;
uniform vec4 uGives;
uniform vec3 uLamp;
void main() {
	vec3 to = uLamp - vPlace;
	float far = dot(to, to);
	float edge = smoothstep(${SHINES_OVER.toFixed(1)}, 1.2, length(to.xz));
	vec3 more = uGives.rgb * max(to.y, 0.05) / (sqrt(far) * (0.25 + far));
	gl_FragColor = edge * vec4(more, uGives.a / (1.0 + 1.6 * far));
}
`,
		at: order.glow,
		more: lighter,
		shown(now) {
			const { colour, dark } = lit(now);
			return Math.max(...colour, dark) > 0.01;
		},
	});
	every.push((now) => {
		const { at, colour, dark } = lit(now);
		const [r, g, b] = scale(colour, 2);
		uGives.value.set(r, g, b, dark);
		uFrom.value.set(...at);
	});

	return {
		...given,
		solid,
		way,
		foot,
		into,
		chance,
		shared,
		/** Has something done for each picture. */
		each: (set: (now: Now) => void) => void every.push(set),
		mesh,
		boxed,
		/** What has no surface: see `cloudFragment`. */
		cloud(
			body: string,
			steps: number,
			room: (now: Now) => Room,
			before?: number,
		) {
			boxed(cloudFragment(body, steps, before), room, order.cloud);
		},
		/** Bits that fly off all at once, and fall: where each is follows from the second. */
		bits({ many, since, spread = 0.1, glows = 0, ...it }: Bits) {
			if (many < 1) return;
			const geometry = new InstancedBufferGeometry();
			const plane = new PlaneGeometry(2, 2);
			geometry.setAttribute("position", plane.getAttribute("position"));
			geometry.setIndex(plane.getIndex());
			const [goes, begins] = [
				new Float32Array(many * 4),
				new Float32Array(many * 4),
			];
			for (let i = 0; i < many; i++) {
				const turn = chance() * Math.PI * 2;
				const out = Math.sqrt(chance()) * it.aside;
				goes.set(
					[
						Math.cos(turn) * out,
						it.up * (0.3 + 0.9 * chance()),
						Math.sin(turn) * out,
						chance(),
					],
					i * 4,
				);
				const off = () => (chance() - 0.5) * 2 * spread;
				begins.set([off(), off(), off(), chance()], i * 4);
			}
			geometry.setAttribute("aGoes", new InstancedBufferAttribute(goes, 4));
			geometry.setAttribute("aBegins", new InstancedBufferAttribute(begins, 4));
			geometry.instanceCount = many;
			const uSince = { value: 0 };
			mesh(geometry, {
				uniforms: {
					uSince,
					uBits: { value: new Vector4(it.falls, it.wide, it.lasts, glows) },
					uColour: v3(it.colour),
					uBegin: v3(it.from),
				},
				vertex: bitsVertex,
				fragment: /* glsl */ `
varying vec2 vOn;
varying float vLeft;
uniform vec3 uColour;
uniform vec4 uBits;
void main() {
	float much = smoothstep(1.0, 0.35, length(vOn)) * vLeft;
	if (much < 0.01) discard;
	gl_FragColor = vec4(uColour * much, much * (1.0 - uBits.w));
}
`,
				at: order.bits,
				more: { side: DoubleSide },
				shown: (now) => since(now) > 0 && since(now) < it.lasts + 0.1,
			});
			every.push((now) => {
				uSince.value = since(now);
			});
		},
		/**
		 * What lies on the ground where it lands. `much` and `wide`: how strongly it is seen, 0 to 1, and how far it goes, in
		 * metres. `body` says in GLSL what `float much` is at `vec2 on`, metres from the middle, for that `float wide`.
		 */
		stain(
			colour: V,
			most: number,
			at: (now: Now) => { much: number; wide: number },
			body: string,
		) {
			const uStain = { value: new Vector4() };
			mesh(sheet(ground, foot, 2 * most), {
				uniforms: { uStain, uColour: v3(colour) },
				vertex: groundVertex,
				fragment: /* glsl */ `
varying vec3 vPlace;
uniform vec4 uStain;
uniform vec3 uColour;
${visionNoise}
${nowGlsl}
void main() {
	vec2 on = vPlace.xz - uFoot.xz;
	float wide = uStain.y;
	float much;
	${body}
	much *= uStain.x;
	if (much < 0.004) discard;
	gl_FragColor = vec4(uColour * much, much);
}
`,
				at: order.stain,
				shown: (now) => at(now).much > 0,
			});
			every.push((now) => {
				const { much, wide } = at(now);
				uStain.value.set(much, Math.max(wide, 1e-3), 0, 0);
			});
		},
		/** What light it gives, or keeps away. */
		gives(light: (now: Now) => Shine) {
			lit = (now) =>
				now.there ? light(now) : { at: now.at, colour: [0, 0, 0], dark: 0 };
		},
		lit: (now: Now) => lit(now),
		set(now: Now) {
			shared.uSecond.value = Math.max(0, now.second);
			shared.uGather.value = now.gather;
			shared.uFly.value = now.fly;
			shared.uAfter.value = now.after;
			shared.uAt.value.set(...now.at);
			solid.visible = now.there;
			for (const set of every) set(now);
		},
		dispose() {
			for (const one of gone) one.dispose();
		},
		/** What it has made besides goes with it. */
		keep: (...them: { dispose(): void }[]) => void gone.push(...them),
	};
}

/** They are drawn out along the way they go, as an eye sees what is fast. */
const bitsVertex = /* glsl */ `
attribute vec4 aGoes;
attribute vec4 aBegins;
uniform float uSince;
uniform vec4 uBits;
uniform vec3 uBegin;
uniform vec3 uFoot;
varying vec2 vOn;
varying float vLeft;
vec3 at(float t) {
	// (The air holds them up: they go fast at first.)
	vec3 p = uBegin + aBegins.xyz + aGoes.xyz * (1.0 - exp(-1.6 * t)) / 1.6;
	p.y -= 0.5 * uBits.x * t * t;
	return p;
}
void main() {
	float t = uSince - 0.08 * aBegins.w;
	float life = uBits.z * (0.5 + 0.5 * aGoes.w);
	vec3 p = at(max(t, 0.0));
	vLeft = step(0.0, t) * (1.0 - smoothstep(0.55, 1.0, t / life));
	vLeft *= smoothstep(uFoot.y - 0.01, uFoot.y + 0.02, p.y);
	vec4 seen = viewMatrix * vec4(p, 1.0);
	vec2 way = (viewMatrix * vec4(at(max(t, 0.0) + 0.018), 1.0)).xy - seen.xy;
	float far = length(way);
	way = far > 1e-5 ? way / far : vec2(1.0, 0.0);
	float wide = 0.5 * uBits.y * (0.5 + aGoes.w);
	vOn = position.xy;
	seen.xy += way * position.x * (wide + min(0.5 * far, 0.045)) + vec2(-way.y, way.x) * position.y * wide;
	gl_Position = projectionMatrix * seen;
}
`;

/** Triangles by their corners: three numbers each, and what else each corner has. */
export function geometryOf(
	position: readonly number[],
	index: readonly number[] | undefined,
	more: Readonly<Record<string, readonly [size: number, readonly number[]]>>,
) {
	const geometry = new BufferGeometry();
	const put = (name: string, size: number, data: readonly number[]) =>
		geometry.setAttribute(
			name,
			new BufferAttribute(Float32Array.from(data), size),
		);
	put("position", 3, position);
	for (const [name, [size, data]] of Object.entries(more))
		put(name, size, data);
	if (index) geometry.setIndex([...index]);
	return geometry;
}
