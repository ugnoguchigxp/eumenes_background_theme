/**
 * What a page has and a test has not: a graphics card, a canvas to paint on, and files to fetch. The
 * stand-ins draw nothing that could be looked at. They note what is asked of them, and they are stricter
 * than a browser, which passes over a number that is none or a colour it cannot read without a word.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { vi } from "bun:test";

type Loose = Record<string, unknown>;

/** The numbers of the constants that are reckoned with or read back; all others only have to differ. */
const known: Record<string, number> = {
	NO_ERROR: 0,
	NONE: 0,
	POINTS: 0,
	LINES: 1,
	TRIANGLES: 4,
	TEXTURE0: 0x84c0,
	TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515,
	COLOR_ATTACHMENT0: 0x8ce0,
	UNSIGNED_BYTE: 0x1401,
	UNSIGNED_SHORT: 0x1403,
	UNSIGNED_INT: 0x1405,
	FLOAT: 0x1406,
	HALF_FLOAT: 0x140b,
	DEPTH_BUFFER_BIT: 0x100,
	STENCIL_BUFFER_BIT: 0x400,
	COLOR_BUFFER_BIT: 0x4000,
};
const constants = new Map(Object.entries(known));
const constant = (name: string) => {
	const value = constants.get(name) ?? 0x20000 + constants.size;
	constants.set(name, value);
	return value;
};
/** The types of GLSL as `getActiveUniform` gives them. */
const types: Record<string, number> = {
	float: 0x1406,
	int: 0x1404,
	uint: 0x1405,
	bool: 0x8b56,
	vec2: 0x8b50,
	vec3: 0x8b51,
	vec4: 0x8b52,
	ivec2: 0x8b53,
	ivec3: 0x8b54,
	ivec4: 0x8b55,
	mat2: 0x8b5a,
	mat3: 0x8b5b,
	mat4: 0x8b5c,
	sampler2D: 0x8b5e,
	sampler3D: 0x8b5f,
	samplerCube: 0x8b60,
	sampler2DShadow: 0x8b62,
	sampler2DArray: 0x8dc1,
	samplerCubeShadow: 0x8dc5,
};

type Shader = { source: string };
export type FakeProgram = {
	shaders: Shader[];
	/** What each uniform was last set to. */
	uniforms: Map<string, unknown>;
	inputs: { name: string; type: number; size: number }[];
	attributes: { name: string; type: number; size: number }[];
};
export type Draw = {
	program: FakeProgram;
	/** The picture drawn into; none is the page's own. */
	into: unknown;
	count: number;
	instances: number;
};
const kinds = [
	"Texture",
	"Buffer",
	"Framebuffer",
	"Renderbuffer",
	"VertexArray",
	"Program",
	"Shader",
	"Sampler",
	"Query",
] as const;

/** The lines of a shader that its `#if`s leave, and what it defines. */
function chosen(source: string) {
	const defined = new Map<string, string>();
	const holds = (condition: string) => {
		const sum = condition
			.replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (_, name) =>
				defined.has(name) ? "1" : "0",
			)
			.replace(/\b[A-Za-z_]\w*\b/g, (name) => {
				const value = defined.get(name) ?? "0";
				return /^[\d.]+$/.test(value) ? value : "0";
			});
		return Boolean(new Function(`return (${sum})`)());
	};
	/** For each `#if` one is in: whether its lines count, whether some branch already did, and whether what is round it does. */
	const within: { on: boolean; had: boolean; round: boolean }[] = [];
	const lines: string[] = [];
	for (const line of source.replace(/\/\/.*|\/\*[^]*?\*\//g, "").split("\n")) {
		const on = within.at(-1)?.on ?? true;
		const [, word, rest = ""] = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(line) ?? [];
		if (!word) {
			if (on) lines.push(line);
		} else if (word.startsWith("if")) {
			const own =
				on &&
				(word === "if"
					? holds(rest)
					: defined.has(rest) === (word === "ifdef"));
			within.push({ on: own, had: own, round: on });
		} else if (word === "elif" || word === "else") {
			const last = within.at(-1)!;
			last.on = last.round && !last.had && (word === "else" || holds(rest));
			last.had ||= last.on;
		} else if (word === "endif") within.pop();
		else if (on && word === "define") {
			const [, name, value = ""] = /^(\w+)\s*(.*)$/.exec(rest) ?? [];
			if (name) defined.set(name, value);
		} else if (on && word === "undef") defined.delete(rest);
	}
	return { text: lines.join("\n"), defined };
}

/** What a program's text declares. */
function declared(source: string, words: string) {
	const { text, defined } = chosen(source);
	const found = new Map<string, { name: string; type: number; size: number }>();
	const each = new RegExp(
		`\\b(?:${words})\\s+(?:(?:highp|mediump|lowp)\\s+)?(\\w+)\\s+([^;{}()]+);`,
		"g",
	);
	for (const [, type, names] of text.matchAll(each)) {
		if (!types[type!]) continue;
		for (const one of names!.split(",")) {
			const [, name, many] = /^\s*(\w+)\s*(?:\[\s*(\w+)\s*\])?/.exec(one) ?? [];
			if (!name) continue;
			const size = !many
				? 1
				: /^\d/.test(many)
					? parseInt(many)
					: Number(defined.get(many) ?? 1) || 1;
			// (three.js writes lists of lights as long as there are lights.)
			if (!size) continue;
			found.set(name, {
				name: many ? `${name}[0]` : name,
				type: types[type!]!,
				size,
			});
		}
	}
	return [...found.values()];
}

const finite = (value: unknown): boolean =>
	typeof value === "number"
		? Number.isFinite(value)
		: ArrayBuffer.isView(value) || Array.isArray(value)
			? Array.from(value as unknown as ArrayLike<unknown>).every(finite)
			: true;

export type FakeCard = ReturnType<typeof createCard>;

/** A graphics card that compiles every shader and draws every call, into nothing. */
export function createCard(canvas: { width: number; height: number }) {
	const alive = Object.fromEntries(
		kinds.map((kind) => [kind, new Set<unknown>()]),
	) as Record<(typeof kinds)[number], Set<unknown>>;
	const draws: Draw[] = [];
	const programs: FakeProgram[] = [];
	const state = {
		lost: false,
		/** The shaders that fail to compile: those whose text this finds. */
		refuses: undefined as RegExp | undefined,
		/** Extensions the card has not. */
		without: new Set<string>(),
		/** What `readPixels` gives for every number. */
		pixel: 0,
	};
	let used: FakeProgram | undefined;
	let into: unknown = null;
	const refused = ({ source }: Shader) => state.refuses?.test(source) ?? false;
	const draw = (count: number, instances = 1) => {
		if (!used) throw new Error("Drawn without a program");
		if (!finite([count, instances]) || count < 0 || instances < 0)
			throw new Error(`Drawn ${count} corners ${instances} times`);
		draws.push({ program: used, into, count, instances });
	};
	const parameters: Record<string, () => unknown> = {
		VERSION: () => "WebGL 2.0",
		SHADING_LANGUAGE_VERSION: () => "WebGL GLSL ES 3.00",
		VIEWPORT: () => new Int32Array([0, 0, canvas.width, canvas.height]),
		SCISSOR_BOX: () => new Int32Array([0, 0, canvas.width, canvas.height]),
		MAX_TEXTURE_IMAGE_UNITS: () => 16,
		MAX_COMBINED_TEXTURE_IMAGE_UNITS: () => 32,
		MAX_VERTEX_TEXTURE_IMAGE_UNITS: () => 16,
		MAX_VERTEX_UNIFORM_VECTORS: () => 1024,
		MAX_FRAGMENT_UNIFORM_VECTORS: () => 1024,
		MAX_SAMPLES: () => 4,
		FRAMEBUFFER_BINDING: () => into,
	};
	const limits = new Map(
		Object.entries(parameters).map(([name, value]) => [constant(name), value]),
	);
	const calls: Record<string, (...args: never[]) => unknown> = {
		getContextAttributes: () => ({ alpha: true, antialias: false }),
		isContextLost: () => state.lost,
		getSupportedExtensions: () => [],
		getExtension: (name: string) =>
			state.without.has(name)
				? null
				: new Proxy(
						{
							loseContext: () => {
								state.lost = true;
							},
							restoreContext: () => {
								state.lost = false;
							},
						} as Loose,
						{
							get: (own, key: string) =>
								own[key] ??
								(/^[A-Z]/.test(key) ? constant(key) : () => undefined),
						},
					),
		getParameter: (name: number) => limits.get(name)?.() ?? 8192,
		getError: () => 0,
		getShaderPrecisionFormat: () => ({
			precision: 23,
			rangeMin: 127,
			rangeMax: 127,
		}),
		checkFramebufferStatus: () => constant("FRAMEBUFFER_COMPLETE"),
		getInternalformatParameter: () => new Int32Array([4]),
		createShader: () => made("Shader", { source: "" }),
		shaderSource: (shader: Shader, source: string) => {
			shader.source = source;
		},
		getShaderSource: ({ source }: Shader) => source,
		getShaderParameter: (shader: Shader) => !refused(shader),
		getShaderInfoLog: (shader: Shader) => (refused(shader) ? "refused" : ""),
		createProgram: () => {
			const program: FakeProgram = {
				shaders: [],
				uniforms: new Map(),
				inputs: [],
				attributes: [],
			};
			programs.push(program);
			return made("Program", program);
		},
		attachShader: (program: FakeProgram, shader: Shader) =>
			program.shaders.push(shader),
		linkProgram: (program: FakeProgram) => {
			const text = program.shaders.map(({ source }) => source);
			// (Each shader defines its own.)
			const all = text.flatMap((one) => declared(one, "uniform"));
			program.inputs = [...new Map(all.map((one) => [one.name, one])).values()];
			program.attributes = declared(text[0] ?? "", "attribute|in");
		},
		getProgramParameter: (program: FakeProgram, name: number) =>
			name === constant("ACTIVE_UNIFORMS")
				? program.inputs.length
				: name === constant("ACTIVE_ATTRIBUTES")
					? program.attributes.length
					: !program.shaders.some(refused),
		getProgramInfoLog: () => "",
		getActiveUniform: (program: FakeProgram, i: number) => program.inputs[i],
		getActiveAttrib: (program: FakeProgram, i: number) => program.attributes[i],
		getAttribLocation: (program: FakeProgram, name: string) =>
			program.attributes.findIndex((one) => one.name === name),
		getUniformLocation: (program: FakeProgram, name: string) =>
			program.inputs.some((one) => one.name.replace("[0]", "") === bare(name))
				? { program, name: bare(name) }
				: null,
		getUniformBlockIndex: () => 0,
		useProgram: (program: FakeProgram | null) => {
			used = program ?? undefined;
		},
		bindFramebuffer: (target: number, frame: unknown) => {
			if (target !== constant("READ_FRAMEBUFFER")) into = frame;
		},
		drawArrays: (_mode: number, _first: number, count: number) => draw(count),
		drawElements: (_mode: number, count: number) => draw(count),
		drawArraysInstanced: (_m: number, _f: number, count: number, n: number) =>
			draw(count, n),
		drawElementsInstanced: (
			_m: number,
			count: number,
			_t: number,
			_o: number,
			n: number,
		) => draw(count, n),
		fenceSync: () => ({}),
		clientWaitSync: () => constant("ALREADY_SIGNALED"),
		getSyncParameter: () => constant("SIGNALED"),
		readPixels: (...args: unknown[]) => {
			const out = args.find((one) => ArrayBuffer.isView(one));
			(out as Uint8Array | undefined)?.fill(state.pixel);
		},
	};
	const bare = (name: string) => name.replace(/\[0\]$/, "");
	function made(kind: (typeof kinds)[number], one: object) {
		alive[kind].add(one);
		return one;
	}
	for (const kind of kinds) {
		calls[`create${kind}`] ??= () => made(kind, {});
		calls[`delete${kind}`] = (one: unknown) => alive[kind].delete(one);
		calls[`is${kind}`] = (one: unknown) => alive[kind].has(one);
	}
	const gl = new Proxy({ canvas, drawingBufferWidth: canvas.width } as Loose, {
		get(own, key) {
			if (typeof key !== "string") return undefined;
			if (key === "drawingBufferWidth") return canvas.width;
			if (key === "drawingBufferHeight") return canvas.height;
			if (own[key] !== undefined) return own[key];
			if (/^[A-Z][A-Z0-9_]+[a-z]*$/.test(key)) return constant(key);
			if (calls[key]) return (own[key] = calls[key]);
			if (key.startsWith("uniform"))
				return (own[key] = (
					at: { program: FakeProgram; name: string } | null,
					...values: unknown[]
				) => {
					if (!at) return;
					const last = values.at(-1);
					if (!finite(values))
						throw new Error(`${at.name} is set to ${String(last)}`);
					at.program.uniforms.set(
						at.name,
						values.length === 1 || /Matrix|v$/.test(key)
							? ArrayBuffer.isView(last)
								? Array.from(last as unknown as ArrayLike<number>)
								: last
							: values,
					);
				});
			return (own[key] = () => undefined);
		},
		set(own, key, value) {
			own[key as string] = value;
			return true;
		},
	}) as unknown as WebGL2RenderingContext;
	return {
		gl,
		state,
		draws,
		programs,
		/** What was made and not yet deleted. */
		alive,
		/** How much of each kind is still held, for looking whether all was given back. A lost card holds nothing. */
		held: (): Partial<Record<(typeof kinds)[number], number>> =>
			state.lost
				? {}
				: Object.fromEntries(
						kinds.flatMap((kind) =>
							alive[kind].size ? [[kind, alive[kind].size]] : [],
						),
					),
	};
}

type Matrix = [number, number, number, number, number, number];
type Point = [number, number];

/** The corners of a path, a round one's box in place of it, handed on one by one to `to`. */
const outlines = (to: (x: number, y: number) => void) => {
	const box = (x: number, y: number, w: number, h: number) => {
		to(x, y);
		to(x + w, y);
		to(x, y + h);
		to(x + w, y + h);
	};
	const through = (...n: number[]) => {
		for (let i = 0; i < n.length; i += 2) to(n[i]!, n[i + 1]!);
	};
	const round = (x: number, y: number, rx: number, ry: number) => {
		if (rx < 0 || ry < 0) throw new Error(`A round of ${rx} by ${ry}`);
		const r = Math.max(rx, ry);
		box(x - r, y - r, r * 2, r * 2);
	};
	return {
		moveTo: to,
		lineTo: to,
		quadraticCurveTo: through,
		bezierCurveTo: through,
		arc: (x: number, y: number, r: number) => round(x, y, r, r),
		ellipse: round,
		rect: box,
		roundRect: box,
		closePath: () => {},
	};
};
/** A path kept for later. */
class Outline {
	points: Point[] = [];
	constructor() {
		Object.assign(
			this,
			outlines((x, y) => {
				if (!finite([x, y])) throw new Error(`A path through ${x}, ${y}`);
				this.points.push([x, y]);
			}),
		);
	}
	addPath(other: Outline) {
		this.points.push(...other.points);
	}
}
const colourless =
	/^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgba?|hsla?)\((.+)\)|[a-z]+)$/i;

/** The colour as the four bytes of a pixel. A name or another way of writing it comes out grey: only whether it can be read is looked at. */
function bytes(style: unknown): number {
	if (typeof style !== "string") return 0xff808080;
	const [, , hex, kind, inside] = colourless.exec(style.trim()) ?? [];
	if (!colourless.test(style.trim()) || /NaN|undefined|Infinity/.test(style))
		throw new Error(`No colour: ${style}`);
	if (hex) {
		const long = hex.length < 6 ? hex.replace(/./g, "$&$&") : hex;
		const [r, g, b, a] = [0, 2, 4, 6].map((i) =>
			i < long.length ? parseInt(long.slice(i, i + 2), 16) : 255,
		) as [number, number, number, number];
		return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
	}
	if (!kind?.startsWith("rgb")) return 0xff808080;
	const [r = 0, g = 0, b = 0, a = 1] = inside!
		.split(/[\s,/]+/)
		.map((n) => (n.endsWith("%") ? parseFloat(n) / 100 : parseFloat(n)));
	const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
	return (
		((byte(a * 255) << 24) | (byte(b) << 16) | (byte(g) << 8) | byte(r)) >>> 0
	);
}

export type FakeBrush = ReturnType<typeof createBrush>;

/** A canvas's brush: of every shape it paints the box that holds it, and `getImageData` gives that back. */
export function createBrush(canvas: { width: number; height: number }) {
	let pixels = new Uint32Array(0);
	let size = "";
	const sheet = () => {
		if (size !== `${canvas.width}x${canvas.height}`) {
			size = `${canvas.width}x${canvas.height}`;
			pixels = new Uint32Array(canvas.width * canvas.height);
		}
		return pixels;
	};
	/** How often each thing was asked for. */
	const calls = new Map<string, number>();
	const colours = new Set<string>();
	const kept: { style: Loose; matrix: Matrix }[] = [];
	let matrix: Matrix = [1, 0, 0, 1, 0, 0];
	let path: Point[] = [];
	const style: Loose = {
		fillStyle: "#000000",
		strokeStyle: "#000000",
		lineWidth: 1,
		globalAlpha: 1,
		globalCompositeOperation: "source-over",
		filter: "none",
		font: "10px sans-serif",
	};
	const to = (x: number, y: number) => {
		const [a, b, c, d, e, f] = matrix;
		path.push([a * x + c * y + e, b * x + d * y + f]);
	};
	const shapes = outlines(to);
	const paint = (colour: unknown, clear = false) => {
		if (typeof colour === "string") colours.add(colour);
		const value = clear ? 0 : bytes(colour);
		if (!path.length) return;
		const all = sheet();
		const [xs, ys] = [path.map(([x]) => x), path.map(([, y]) => y)];
		const left = Math.max(0, Math.floor(Math.min(...xs)));
		const right = Math.min(canvas.width, Math.ceil(Math.max(...xs)));
		const top = Math.max(0, Math.floor(Math.min(...ys)));
		const low = Math.min(canvas.height, Math.ceil(Math.max(...ys)));
		if (right <= left) return;
		for (let y = top; y < low; y++)
			all.fill(value, y * canvas.width + left, y * canvas.width + right);
	};
	const alone = (
		x: number,
		y: number,
		w: number,
		h: number,
		by: () => void,
	) => {
		const before = path;
		path = [];
		shapes.rect(x, y, w, h);
		by();
		path = before;
	};
	/** Goes along a path that was kept, in place of the one being drawn. */
	const along = (own: unknown, by: () => void) => {
		if (!(own instanceof Outline)) return by();
		const before = path;
		path = [];
		for (const [x, y] of own.points) to(x, y);
		by();
		path = before;
	};
	const times = (m: Matrix) => {
		const [a, b, c, d, e, f] = matrix;
		matrix = [
			a * m[0] + c * m[1],
			b * m[0] + d * m[1],
			a * m[2] + c * m[3],
			b * m[2] + d * m[3],
			a * m[4] + c * m[5] + e,
			b * m[4] + d * m[5] + f,
		];
	};
	const gradient = () => ({
		addColorStop(at: number, colour: string) {
			if (!(at >= 0 && at <= 1)) throw new Error(`No place in a run: ${at}`);
			bytes(colour);
			colours.add(colour);
		},
	});
	const tools: Record<string, (...args: never[]) => unknown> = {
		save: () => kept.push({ style: { ...style }, matrix }),
		restore: () => {
			const last = kept.pop();
			if (!last) throw new Error("Restored more often than saved");
			matrix = last.matrix;
			Object.assign(style, last.style);
		},
		translate: (x: number, y: number) => times([1, 0, 0, 1, x, y]),
		scale: (x: number, y: number) => times([x, 0, 0, y, 0, 0]),
		rotate: (by: number) =>
			times([Math.cos(by), Math.sin(by), -Math.sin(by), Math.cos(by), 0, 0]),
		transform: (...m: number[]) => times(m as Matrix),
		setTransform: (...m: number[]) => {
			matrix = m.length === 6 ? (m as Matrix) : [1, 0, 0, 1, 0, 0];
		},
		resetTransform: () => {
			matrix = [1, 0, 0, 1, 0, 0];
		},
		beginPath: () => {
			path = [];
		},
		...shapes,
		// (What is painted past it is painted all the same.)
		clip: () => {},
		fill: (own?: Outline) => along(own, () => paint(style.fillStyle)),
		stroke: (own?: Outline) => along(own, () => paint(style.strokeStyle)),
		fillRect: (x: number, y: number, w: number, h: number) =>
			alone(x, y, w, h, () => paint(style.fillStyle)),
		strokeRect: (x: number, y: number, w: number, h: number) =>
			alone(x, y, w, h, () => paint(style.strokeStyle)),
		clearRect: (x: number, y: number, w: number, h: number) =>
			alone(x, y, w, h, () => paint(undefined, true)),
		drawImage: (image: { width: number; height: number }, ...n: number[]) => {
			const [x = 0, y = 0, w = image.width, h = image.height] = n.slice(
				n.length === 8 ? 4 : 0,
			);
			alone(x, y, w, h, () => paint("#808080"));
		},
		createLinearGradient: gradient,
		createRadialGradient: gradient,
		createConicGradient: gradient,
		createPattern: () => ({ setTransform: () => {} }),
		measureText: (text: string) => ({ width: text.length * 6 }),
		createImageData: (w: number, h: number) => ({
			width: w,
			height: h,
			data: new Uint8ClampedArray(w * h * 4),
		}),
		getImageData: (x: number, y: number, w: number, h: number) => {
			const all = sheet();
			const out = new Uint32Array(w * h);
			for (let j = 0; j < h; j++)
				for (let i = 0; i < w; i++)
					out[j * w + i] = all[(y + j) * canvas.width + x + i] ?? 0;
			return {
				width: w,
				height: h,
				data: new Uint8ClampedArray(out.buffer),
			};
		},
		putImageData: (
			from: { width: number; height: number; data: Uint8ClampedArray },
			x: number,
			y: number,
		) => {
			const all = sheet();
			const { data, width } = from;
			for (let i = 0; i < width * from.height; i++) {
				const [px, py] = [x + (i % width), y + Math.floor(i / width)];
				if (px < 0 || px >= canvas.width || py < 0 || py >= canvas.height)
					continue;
				const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
				all[py * canvas.width + px] =
					((a! << 24) | (b! << 16) | (g! << 8) | r!) >>> 0;
			}
		},
	};
	const brush = new Proxy(style, {
		get(own, key) {
			if (key === "canvas") return canvas;
			const tool = tools[key as string];
			if (!tool) return own[key as string];
			return (...args: never[]) => {
				if (!finite(args))
					throw new Error(`${String(key)}(${args.map(String).join(", ")})`);
				calls.set(key as string, (calls.get(key as string) ?? 0) + 1);
				return tool(...args);
			};
		},
		set(own, key, value) {
			if (String(key).endsWith("Style")) bytes(value);
			if (!finite(value)) throw new Error(`${String(key)} = ${value}`);
			own[key as string] = value;
			return true;
		},
	}) as unknown as CanvasRenderingContext2D;
	return {
		brush,
		calls,
		colours,
		/** Saves that were never taken back. */
		open: () => kept.length,
		/** The share of the canvas that anything was painted on. */
		painted: () => {
			const all = sheet();
			let n = 0;
			for (const pixel of all) if (pixel) n++;
			return n / Math.max(1, all.length);
		},
	};
}

type Answer = (message: never) => unknown;
/** What a thread's script is replaced by; `apart` has a real thread run it, out of sight but at full speed. */
export type Answers = Readonly<Record<string, Answer | "apart">>;
/** The scripts of the threads that were started, by where they lie: what each does with a message. */
const scripts = new Map<string, Promise<Answer>>();
let working: Promise<unknown> = Promise.resolve();

/** Reads a thread's script here, and takes what it listens with. A script is only ever read once, so its own memory lasts. */
async function scriptOf(path: string): Promise<Answer> {
	const page = globalThis as unknown as Loose;
	const before = page.onmessage;
	await import(path);
	const own = page.onmessage as Answer;
	page.onmessage = before;
	return own;
}

/**
 * Threads that work in the page itself, one message after the other, so that what they do is seen. What
 * is handed over is gone from the one who gave it, as between real threads. `answers` stand in for the
 * scripts named (`"tree-worker"`): what they return is sent back.
 */
function threads(answers: Answers) {
	const page = globalThis as unknown as Loose;
	const Real = globalThis.Worker;
	return class Thread {
		onmessage: ((event: { data: unknown }) => void) | null = null;
		onerror: ((event: unknown) => void) | null = null;
		gone = false;
		path: string;
		name: string;
		constructor(url: URL | string) {
			this.path = fileURLToPath(String(url).replace(/[?#].*$/, ""));
			this.name = /([^/]+)\.ts$/.exec(this.path)![1]!;
			if (answers[this.name] === "apart")
				return new Real(this.path) as unknown as Thread;
		}
		postMessage(message: unknown, memory: Transferable[] = []) {
			const data = structuredClone(message, { transfer: memory }) as never;
			const { name } = this;
			working = working.then(() => this.#work(name, data)).catch(() => {});
		}
		async #work(name: string, data: never) {
			if (this.gone) return;
			const give = (made: unknown, memory: Transferable[] = []) => {
				const own = structuredClone(made, { transfer: memory });
				setTimeout(() => {
					if (!this.gone) this.onmessage?.({ data: own });
				});
			};
			try {
				const answer = answers[name];
				if (typeof answer === "function") return give(await answer(data));
				if (!scripts.has(this.path))
					scripts.set(this.path, scriptOf(this.path));
				const script = await scripts.get(this.path)!;
				await new Promise<void>((done) => {
					page.postMessage = (made: unknown, memory: Transferable[]) => {
						give(made, memory);
						done();
					};
					script({ data } as never);
				});
			} catch (error) {
				if (!this.gone) this.onerror?.(error);
			}
		}
		terminate() {
			this.gone = true;
		}
	};
}

/**
 * Gives the page a card, brushes, pictures, threads and the package's own files. `restore` takes them away again;
 * call it in `afterEach`, or the next test of the file finds them still there.
 */
export function standIn(answers: Answers = {}) {
	const cards: FakeCard[] = [];
	const brushes: FakeBrush[] = [];
	const contexts = new WeakMap<object, unknown>();
	const hosts: HTMLElement[] = [];
	const state = { webgl: true };
	const contextOf = (
		canvas: { width: number; height: number },
		kind: string,
	) => {
		if (kind !== "2d" && !state.webgl) return null;
		let context = contexts.get(canvas);
		if (!context) {
			if (kind === "2d") {
				const made = createBrush(canvas);
				brushes.push(made);
				context = made.brush;
			} else {
				const made = createCard(canvas);
				cards.push(made);
				context = made.gl;
			}
			contexts.set(canvas, context);
		}
		return context;
	};
	const context = vi
		.spyOn(HTMLCanvasElement.prototype, "getContext")
		.mockImplementation(function (this: HTMLCanvasElement, kind: string) {
			return contextOf(this, kind);
		} as never);
	class Sheet {
		constructor(
			public width: number,
			public height: number,
		) {}
		getContext(kind: string) {
			return contextOf(this, kind);
		}
		transferToImageBitmap() {
			return { width: this.width, height: this.height, close() {} };
		}
	}
	const read = globalThis.fetch;
	const swapped: Loose = {
		OffscreenCanvas: Sheet,
		Path2D: Outline,
		Worker: threads(answers),
		postMessage: undefined,
		createImageBitmap: async (
			_from: unknown,
			...rest: [number, number, number, number] | [Loose?]
		) => {
			const [x, , w, h] = rest as [unknown, number, number, number];
			const asked = (typeof x === "object" ? x : {}) as Loose | undefined;
			return {
				width: w ?? asked?.resizeWidth ?? 4,
				height: h ?? asked?.resizeHeight ?? 4,
				close() {},
			};
		},
		// The files lie beside the sources; what a bundler is told after the `?` is not part of their names.
		fetch: async (from: string | URL | Request, options?: RequestInit) => {
			const url = from instanceof Request ? from.url : String(from);
			if (!url.startsWith("file:")) return read(from, options);
			const path = fileURLToPath(url.replace(/[?#].*$/, ""));
			if (!existsSync(path)) throw new Error(`No file: ${path}`);
			return new Response(await Bun.file(path).arrayBuffer());
		},
	};
	const page = globalThis as unknown as Loose;
	// No picture is ever opened: each says at once that it is there, and is 4 by 4.
	const source = Object.getOwnPropertyDescriptor(
		HTMLImageElement.prototype,
		"src",
	)!;
	Object.defineProperty(HTMLImageElement.prototype, "src", {
		configurable: true,
		get: source.get,
		set(this: HTMLImageElement) {
			this.width = 4;
			this.height = 4;
			setTimeout(() => this.dispatchEvent(new Event("load")));
		},
	});
	const before = Object.keys(swapped).map(
		(name) => [name, Object.getOwnPropertyDescriptor(page, name)] as const,
	);
	for (const [name, value] of Object.entries(swapped))
		Object.defineProperty(page, name, {
			value,
			configurable: true,
			writable: true,
		});
	return {
		/** The cards in the order they were asked for: one for each canvas. */
		cards,
		/** The brushes, one for each canvas painted on. */
		brushes,
		/** `webgl: false` is a page without a card. */
		state,
		/** Waits for the simulated threads to work and for their posted replies to arrive. */
		async settleThreads() {
			await working;
			await new Promise<void>((done) => setTimeout(done));
		},
		/** An area of the page this large, for a theme to be put into. */
		host(width = 640, height = 360) {
			const host = document.createElement("div");
			Object.defineProperty(host, "clientWidth", { value: width });
			Object.defineProperty(host, "clientHeight", { value: height });
			document.body.append(host);
			hosts.push(host);
			return host;
		},
		restore() {
			for (const host of hosts) host.remove();
			context.mockRestore();
			Object.defineProperty(HTMLImageElement.prototype, "src", source);
			for (const [name, own] of before)
				if (own) Object.defineProperty(page, name, own);
				else delete page[name];
		},
	};
}

/**
 * Runs a theme's loop, `step` seconds of its own clock at a time, until `enough` holds. In between, its
 * files and threads have their turn. Returns where the clock stands; fails if it takes longer than `longest` ms.
 */
export async function play(
	layer: { render(seconds: number, still: boolean): boolean },
	enough: () => boolean,
	{ from = 0, step = 1 / 24, still = false, longest = 40_000 } = {},
) {
	const begun = performance.now();
	let clock = from;
	while (!enough()) {
		if (performance.now() - begun > longest)
			throw new Error(`Not there after ${longest} ms, at ${clock} s`);
		clock += step;
		layer.render(clock, still);
		await new Promise((resume) => setTimeout(resume, 1));
	}
	return clock;
}
