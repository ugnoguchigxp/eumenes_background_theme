import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from "bun:test";
import { createSceneryClock } from "../src/parts/climate/clock";
import type { SceneryTime } from "../src/parts/climate/choice";
import { HEIGHTS } from "../src/parts/mountains/maps";
import { MASSIF } from "../src/algorithms/mountain";
import { TILE } from "../src/parts/noise";
import { knownWide } from "../src/parts/vision/blocks";
import { visions, type Look } from "../src/parts/vision/kinds";
import { visionPictures } from "../src/parts/vision/picture";
import { createAerial, type FlightChoice } from "../src/themes/flight";
import { createCourse, type FlightPose } from "../src/themes/flight/course";
import {
	flightCountries,
	type FlightCountry,
} from "../src/themes/flight/environment";
import { cratersNear, desertOasis, footing } from "../src/themes/flight/ground";
import { oasesAround, type Oasis } from "../src/themes/flight/oasis";
import { createFlightScene } from "../src/themes/flight/scene";
import { flightGlow } from "../src/themes/flight/vision";
import { quietly } from "./quiet";
import { play, standIn, type Answers, type Draw } from "./stand-ins";

// The makers answer at once with hills of one shape: what is drawn is looked at, not the land.
const cone = new Float32Array(HEIGHTS * HEIGHTS);
for (let j = 0; j < HEIGHTS; j++)
	for (let i = 0; i < HEIGHTS; i++) {
		const cell = MASSIF / HEIGHTS;
		const off = Math.hypot(
			(i + 0.5) * cell - MASSIF / 2,
			(j + 0.5) * cell - MASSIF / 2,
		);
		// With a hollow in its top, so that the volcanoes have craters.
		cone[j * HEIGHTS + i] =
			off < 250 ? 500 + off * 0.8 : Math.max(0, 700 - (off - 250) * 0.3);
	}
const picture = () => [new Uint16Array(4)];

type Asked = { index: number; order: { what?: string } };
const makers: Answers = {
	"mountain-worker": ({ index }: Asked) => ({
		index,
		made: { levels: picture(), height: cone },
	}),
	"lava-worker": ({ index }: Asked) => ({ index, made: new Uint8Array(3) }),
	"dune-worker": ({ index, order: { what } }: Asked) => {
		const flat = (side: number) => new Float32Array(side * side);
		const made =
			what === "rock"
				? { layers: [picture()], height: cone }
				: what === "ripples"
					? { layers: [[picture()]], height: flat(1) }
					: {
							layers: [picture(), picture()],
							height: flat(what === "great" ? 512 : 256),
							room: flat(what === "great" ? 512 : 256),
						};
		return { index, made };
	},
};
const broken: Answers = Object.fromEntries(
	Object.keys(makers).map((name) => [
		name,
		() => {
			throw new Error("no room");
		},
	]),
);

const noon = () => new Date(2026, 5, 15, 12);
const has = ({ program }: Draw, uniform: string) =>
	program.inputs.some(({ name }) => name.replace("[0]", "") === uniform);
const last = (draws: readonly Draw[], uniform: string) =>
	draws.findLast((draw) => has(draw, uniform));
/** The value a program that was drawn with has for `name`. */
const told = (draws: readonly Draw[], name: string) =>
	last(draws, name)?.program.uniforms.get(name);
const runs = (draws: readonly Draw[], text: string) =>
	draws.filter((draw) => draw.program.shaders[1]!.source.includes(text));

describe("the flight's layer", () => {
	let page: ReturnType<typeof standIn>;
	afterEach(() => page.restore());

	/** A layer in a small area, its land chosen; `drawn` waits until its first picture. */
	function layer(
		land: FlightChoice["land"],
		{ answers = makers, random = (): number => 0, lost = () => {} } = {},
	) {
		page = standIn(answers);
		/** An area whose size can change. */
		const host = document.createElement("div");
		const size = { width: 320, height: 180 };
		Object.defineProperties(host, {
			clientWidth: { get: () => size.width },
			clientHeight: { get: () => size.height },
		});
		document.body.append(host);
		const aerial = createAerial(host, lost, { seed: 3, now: noon, random });
		aerial.environment({ time: "day", land });
		const card = () => page.cards[0];
		const canvas = () => host.querySelector("canvas")!;
		return {
			aerial,
			host,
			size,
			card,
			canvas,
			/** Until the first picture is on the page, or the layer is lost. */
			drawn: () =>
				play(
					aerial,
					() => aerial.lost || !!card()?.draws.some(({ into }) => !into),
				),
		};
	}

	test("is lost, and says so once, without a card", async () => {
		let told = 0;
		page = standIn();
		page.state.webgl = false;
		const aerial = createAerial(page.host(), () => told++, { seed: 1 });
		const said = await quietly(() => play(aerial, () => aerial.lost));
		expect(said).toEqual([expect.stringMatching(/^Flight unavailable: /)]);
		expect(told).toBe(1);
		expect(aerial.render(1, false)).toBe(true);
		expect(aerial.render(2, true)).toBe(false);
		aerial.dispose();
	});

	test("is lost when the country it flies over cannot be made", async () => {
		let told = 0;
		const { aerial, canvas, drawn } = layer("clouds", {
			answers: broken,
			lost: () => told++,
		});
		const said = await quietly(drawn);
		expect(said).toEqual([
			"Flight unavailable: what stands in clouds could not be made",
		]);
		expect(aerial.lost).toBe(true);
		// Told once that the scene is there, and once that it is lost.
		expect(told).toBe(2);
		expect(canvas().style.opacity).toBe("0");
		aerial.dispose();
	});

	test("with `auto`, leaves out a country that cannot be made and flies on to another", async () => {
		let turn = 0;
		const { aerial, drawn } = layer("auto", {
			answers: { ...makers, "dune-worker": broken["dune-worker"]! },
			random: () => (turn = (turn + 0.37) % 1),
		});
		const seen = new Set<FlightCountry>([aerial.country]);
		const said = await quietly(async () => {
			let clock = await drawn();
			// Every country is flown for some three minutes.
			for (let i = 0; i < 4000 && seen.size < 3; i++) {
				aerial.render((clock += 0.25), false);
				seen.add(aerial.country);
				if (i % 50 === 0) await new Promise((resume) => setTimeout(resume, 1));
			}
		});
		expect(said).toEqual([
			"Flight unavailable: what stands in desert could not be made",
		]);
		expect(seen.size).toBe(3);
		expect(seen).not.toContain("desert");
		expect(aerial.lost).toBe(false);
		aerial.dispose();
	}, 60_000);

	test("fades from one country over to the one chosen, and turns from a choice that is changed on the way", async () => {
		const { aerial, canvas, drawn } = layer("ocean");
		let clock = await drawn();
		expect(aerial.country).toBe("ocean");
		aerial.environment({ time: "day", land: "glacier" });
		aerial.render((clock += 0.1), false);
		aerial.render((clock += 0.3), false);
		const half = Number(canvas().style.opacity);
		expect(half).toBeGreaterThan(0);
		expect(half).toBeLessThan(1);
		expect(aerial.country).toBe("ocean");
		aerial.environment({ time: "day", land: "clouds" });
		await play(
			aerial,
			() => aerial.country === "clouds" && canvas().style.opacity === "",
			{ from: clock },
		);
		expect(aerial.flown).toBeGreaterThan(0);
		aerial.dispose();
	});

	test("goes over at once under a still picture, which does not move on", async () => {
		const { aerial, canvas, drawn, card } = layer("ocean");
		const clock = await drawn();
		const flown = aerial.flown;
		expect(aerial.render(clock + 5, true)).toBe(false);
		expect(aerial.flown).toBe(flown);
		// The camera and the wave phase both stay put across a shader change.
		const phase = told(card()!.draws, "uTime");
		expect(phase).toBeDefined();
		aerial.vision("metal");
		expect(aerial.render(clock + 8, true)).toBe(false);
		expect(told(card()!.draws, "uTime")).toBe(phase);
		expect(told(card()!.draws, "uTurn")).toBe(0);
		aerial.vision("none");
		aerial.environment({ time: "night", land: "desert" });
		aerial.render(clock + 5, true);
		await play(aerial, () => canvas().style.opacity === "", {
			from: clock + 5,
			still: true,
		});
		expect(aerial.country).toBe("desert");
		expect(aerial.flown).toBe(0);
		aerial.dispose();
	});

	test("lights the figure less by night than by day", async () => {
		const { aerial, drawn } = layer("ocean");
		let clock = await drawn();
		aerial.render((clock += 0.1), true);
		const [, , , day, , , darkDay, shadowDay] = aerial.light;
		aerial.environment({ time: "night", land: "ocean" });
		aerial.render((clock += 0.1), true);
		const [, , , night, , , darkNight, shadowNight] = aerial.light;
		expect(night!).toBeLessThan(day!);
		expect(darkNight!).toBeGreaterThan(darkDay!);
		expect(shadowNight!).toBeLessThan(shadowDay!);
		aerial.dispose();
	});

	test("draws in the vision it is given, and at the size of its area", async () => {
		const { aerial, host, size, card, canvas, drawn } = layer("clouds");
		let clock = await drawn();
		expect(canvas().width).toBe(320);
		Object.assign(size, { width: 4000, height: 3000 });
		aerial.resize();
		// No more pixels than full HD has, however large the area.
		expect(canvas().width * canvas().height).toBeLessThanOrEqual(
			1920 * 1080 * 1.01,
		);
		aerial.vision("rust");
		card()!.draws.length = 0;
		aerial.render((clock += 0.1), false);
		expect(runs(card()!.draws, visionPictures.rust)).toHaveLength(1);
		aerial.dispose();
		expect(host.querySelector("canvas")).toBeNull();
		host.remove();
	});

	test.each([
		["a shader of a vision does not compile", "rust"],
		["the card loses its context", undefined],
	] as const)("is lost when %s", async (_, vision) => {
		let told = 0;
		const { aerial, card, canvas, drawn } = layer("ocean", {
			lost: () => told++,
		});
		let clock = await drawn();
		const before = told;
		if (vision) {
			card()!.state.refuses = /uniform bool uMolten/;
			aerial.vision(vision);
			// A still picture does not wait for the card: what does not compile shows at once.
			const said = await quietly(() =>
				expect(aerial.render((clock += 0.1), true)).toBe(false),
			);
			expect(said).toEqual([expect.stringContaining("refused")]);
		} else canvas().dispatchEvent(new Event("webglcontextlost"));
		expect(aerial.lost).toBe(true);
		expect(told).toBe(before + 1);
		canvas().dispatchEvent(new Event("webglcontextlost"));
		expect(told).toBe(before + 1);
		card()!.draws.length = 0;
		aerial.render((clock += 0.1), false);
		aerial.resize();
		expect(card()!.draws).toHaveLength(0);
		aerial.dispose();
	});

	test("disposed before its scene has come, takes no card at all", async () => {
		page = standIn(makers);
		const host = page.host();
		createAerial(host, undefined, { seed: 1 }).dispose();
		await new Promise((resume) => setTimeout(resume, 50));
		expect(page.cards).toHaveLength(0);
		expect(host.querySelector("canvas")).toBeNull();
	});
});

describe("the flight's scene", () => {
	let page: ReturnType<typeof standIn>;
	let scene: ReturnType<typeof createFlightScene>;
	const look: Look = { vision: "none" };
	let seconds = 0;

	beforeAll(async () => {
		page = standIn(makers);
		scene = createFlightScene(document.createElement("canvas"), 7, look);
		scene.resize(320, 180, 1);
		for (const land of flightCountries)
			await new Promise<void>((done, failed) =>
				scene.raise(done, () => failed(new Error(land)), land),
			);
	}, 60_000);
	afterAll(() => {
		scene.dispose();
		page.restore();
	});

	const card = () => page.cards[0]!;
	const sky = (time: SceneryTime) => {
		const clock = createSceneryClock(noon);
		clock.environment({ time, season: "summer", weather: "clear" });
		return clock.frame(0, 0, true, false);
	};
	const day = sky("day");
	const poseOf = (land: FlightCountry, own: Partial<FlightPose> = {}) => ({
		...createCourse(land, 7).pose(),
		...own,
	});
	/** Everything drawn for one picture, `step` seconds after the last. */
	function drawn(
		land: FlightCountry,
		pose = poseOf(land),
		{ light = day, step = 1 / 24, still = false } = {},
	) {
		card().draws.length = 0;
		scene.draw(land, pose, light, (seconds += step), still);
		return [...card().draws];
	}
	/** A pose `off` metres before a place, looking at it, `up` metres over it. */
	function towards(
		land: FlightCountry,
		to: { x: number; z: number },
		off: number,
		y: number,
	) {
		const [x, z] = [to.x, to.z + off];
		const tile: [number, number] = [Math.floor(x / TILE), Math.floor(z / TILE)];
		return poseOf(land, {
			tile,
			x: x - tile[0] * TILE,
			z: z - tile[1] * TILE,
			y,
			yaw: 0,
			pitch: -0.2,
			roll: 0,
		});
	}

	test("puts a picture of every country on the page, with clouds or smoke where the country has them", () => {
		for (const land of flightCountries) {
			expect(scene.ready(land), land).toBe(true);
			const draws = drawn(land);
			expect(draws.at(-1)!.into, land).toBeNull();
			expect(told(draws, "uClouded"), land).toBe(land === "desert" ? 0 : 1);
		}
	});

	test("mirrors the ice country in its water from above, and no other", () => {
		const into = (draws: Draw[]) =>
			new Set(draws.filter((d) => has(d, "uInner")).map((d) => d.into));
		expect(into(drawn("glacier")).size).toBe(2);
		expect(into(drawn("ocean")).size).toBe(1);
		const under = poseOf("glacier", { y: footing.glacier.water - 5 });
		expect(into(drawn("glacier", under)).size).toBe(1);
	});

	test("cuts the ice round the eye and keeps it until the eye goes far", () => {
		const made = () => card().alive.VertexArray.size;
		const pose = poseOf("glacier");
		drawn("glacier", pose);
		const patches = made();
		const ice = drawn("glacier", pose).filter((d) => has(d, "uPatch"));
		expect(ice.length).toBeGreaterThan(0);
		expect(made()).toBe(patches);
		// Far on, others are cut and those behind are dropped, not piled up.
		for (let i = 1; i <= 6; i++)
			drawn("glacier", poseOf("glacier", { x: pose.x + i * 9000 }));
		expect(made()).toBeLessThan(patches * 2);
	});

	test("casts the sun by day, and by night the moon with less glare and no shimmer of heat", () => {
		const by = drawn("desert");
		const noonGlare = told(by, "uGlare") as number[];
		const noonHeat = told(by, "uHeat") as number;
		const night = drawn("desert", poseOf("desert"), { light: sky("night") });
		expect(noonHeat).toBeGreaterThan(0);
		expect(told(night, "uHeat")).toBe(0);
		expect((told(night, "uGlare") as number[])[0]!).toBeLessThan(noonGlare[0]!);
	});

	test("draws the palms of an oasis near by, simpler from farther off, and their shade once for each sun", () => {
		let oasis: Oasis | undefined;
		for (let i = 0; i < 40 && !oasis; i++)
			oasis = oasesAround(desertOasis, i * 16384, 0, 0, 0).near[0];
		const at = (off: number) =>
			towards("desert", oasis!, off, oasis!.level + 200);
		const palms = (draws: Draw[]) =>
			draws.filter((d) => has(d, "uGroveAt") && d.instances > 0);
		/** Seen along the sun's rays: the only drawing of the palms that is not in the picture. */
		const shade = (draws: Draw[]) =>
			draws.filter((d) => d.instances > 1 && !has(d, "uGroveAt"));
		const near = drawn("desert", at(700));
		expect(palms(near)).toHaveLength(1);
		expect(shade(near)).toHaveLength(1);
		expect(shade(drawn("desert", at(700)))).toHaveLength(0);
		expect(
			shade(drawn("desert", at(700), { light: sky("evening") })),
		).toHaveLength(1);
		const far = drawn("desert", at(5000));
		expect(palms(far)[0]!.count).toBeLessThan(palms(near)[0]!.count);
		expect(palms(far)[0]!.instances).toBe(palms(near)[0]!.instances);
		/** A place with no water within sight. */
		let dry = 0;
		while (
			oasesAround(desertOasis, dry, 0, 0, 0).near.some(
				(one) => Math.hypot(one.x - dry, one.z) < 10_000,
			)
		)
			dry += 5000;
		expect(
			palms(drawn("desert", towards("desert", { x: dry, z: 0 }, 0, 300))),
		).toHaveLength(0);
	});

	/** Before a crater that throws fire. */
	function volcano() {
		const vent = cratersNear(0, 0, 4).find((v) => v.stage === "erupting")!;
		return towards("volcano", vent, 1200, vent.y + 400);
	}

	test("throws fire and smoke over a burning crater, but leaves the fire itself to the Flame vision", () => {
		const pose = volcano();
		const draws = drawn("volcano", pose);
		expect(draws.some((d) => has(d, "uPart"))).toBe(true);
		expect(draws.some((d) => has(d, "uMetre") && d.count === 4200)).toBe(true);
		expect(told(draws, "uCount") as number).toBeGreaterThan(0);
		look.vision = "flame";
		const flame = drawn("volcano", pose);
		look.vision = "none";
		drawn("volcano", pose);
		expect(flame.some((d) => has(d, "uPart"))).toBe(false);
		expect(told(flame, "uMolten")).toBe(1);
	});

	test.each(visions.filter((vision) => vision !== "none"))(
		"paints the picture in the %s vision, and gives its pictures back after",
		(vision) => {
			drawn("clouds");
			const before = card().held().Texture!;
			look.vision = vision;
			drawn("clouds");
			const draws = drawn("clouds");
			if (vision === "metal") {
				// The ground reflects before fog. The last pass just shows the result.
				expect(told(draws, "uPolished")).toBe(1);
				expect(
					runs(draws, "vec3 vision(vec2 uv) { return shownAt(uv); }"),
				).toHaveLength(1);
				expect(runs(draws, visionPictures.metal)).toHaveLength(0);
			} else expect(runs(draws, visionPictures[vision])).toHaveLength(1);
			expect(draws.at(-1)!.into).toBeNull();
			expect(told(draws, "uStrength")).toBe(flightGlow(vision));
			expect(card().held().Texture!).toBeGreaterThan(before);
			look.vision = "none";
			const plain = drawn("clouds");
			expect(plain.some((d) => has(d, "uStrength"))).toBe(false);
			expect(told(plain, "uPolished")).toBe(0);
			expect(card().held().Texture!).toBe(before);
		},
	);

	test("waits with a new vision until the card has its programs, but not under a still picture", () => {
		const fresh = createFlightScene(document.createElement("canvas"), 1, look);
		const own = page.cards.at(-1)!;
		const asked = own.gl.getProgramParameter;
		try {
			const done = own.gl.getExtension(
				"KHR_parallel_shader_compile",
			)!.COMPLETION_STATUS_KHR;
			own.gl.getProgramParameter = (program, name) =>
				name === done ? false : asked(program, name);
			const paint = (still: boolean) => {
				own.draws.length = 0;
				fresh.draw("ocean", poseOf("ocean"), day, 1, still);
				return runs(own.draws, visionPictures.hologram).length;
			};
			look.vision = "hologram";
			expect(paint(false)).toBe(0);
			expect(paint(true)).toBe(1);
		} finally {
			look.vision = "none";
			fresh.dispose();
		}
		expect(own.held()).toEqual({});
	});

	test("cuts cubes out of the sea on one level floor, into a table of all that are known", () => {
		look.vision = "voxel";
		const sea = drawn("ocean");
		// The first time they are made several times over, to know the ground at once.
		const tables = (draws: Draw[]) =>
			draws.filter((d) => has(d, "uCount") && d.count > 3 && d.into).length;
		const again = drawn("ocean");
		expect(tables(sea)).toBeGreaterThan(tables(again));
		expect(tables(again)).toBeGreaterThan(0);
		expect(told(again, "uSea") as number).toBeLessThan(0);
		const known = again.find((d) => has(d, "uCount") && d.count > 3)!;
		expect(known.count).toBeLessThan(knownWide * knownWide * 2);
		expect(told(drawn("clouds"), "uSea")).toBe(0);
		// Cubes are of the page's pixels: a larger picture makes its pictures anew, and only those.
		const held = () => card().held().Texture!;
		const small = held();
		scene.resize(640, 360, 1);
		drawn("clouds");
		drawn("clouds");
		scene.resize(320, 180, 1);
		drawn("clouds");
		expect(held()).toBe(small);
		look.vision = "none";
		drawn("clouds");
	});

	test("draws a manga page from the one before, unless too long has passed", () => {
		look.vision = "manga";
		drawn("ocean");
		expect(told(drawn("ocean"), "uFollows")).toBe(1);
		expect(told(drawn("ocean", undefined, { step: 30 }), "uFollows")).toBe(0);
		look.vision = "none";
		drawn("ocean");
	});

	test("lets the Flame vision's fire burn on from picture to picture, and starts it anew after a change of size", () => {
		look.vision = "flame";
		const pose = poseOf("desert");
		const first = drawn("desert", pose).length;
		const next = drawn("desert", pose).length;
		expect(next).toBeGreaterThan(8);
		expect(next).toBeLessThanOrEqual(first);
		const held = card().held().Texture!;
		scene.resize(960, 540, 1);
		drawn("desert", pose);
		scene.resize(320, 180, 1);
		drawn("desert", pose);
		expect(card().held().Texture!).toBe(held);
		look.vision = "none";
		drawn("desert", pose);
	});

	test("has birds come into the picture after a while, drawn many at a time", async () => {
		let flock: Draw | undefined;
		const pose = poseOf("ocean");
		for (let i = 0; i < 900 && !(flock && scene.nearestBird < 1e9); i++) {
			const draws = drawn("ocean", pose, { step: 0.25 });
			flock = draws.find((d) => has(d, "uPoses") && d.instances > 0) ?? flock;
			// Their files are read meanwhile.
			if (i % 20 === 0) await new Promise((resume) => setTimeout(resume, 5));
		}
		expect(flock?.instances).toBeGreaterThan(0);
		expect(scene.nearestBird).toBeLessThan(2000);
		// Another country has birds of its own: those about are let go.
		drawn("desert");
		expect(scene.nearestBird).toBe(Number.POSITIVE_INFINITY);
	}, 60_000);

	test("gives back all it took from the card when disposed, whatever it had drawn", async () => {
		const other = createFlightScene(document.createElement("canvas"), 2, look);
		const own = page.cards.at(-1)!;
		other.resize(320, 180, 1);
		for (const land of flightCountries)
			await new Promise<void>((done) => other.raise(done, done, land));
		for (const vision of visions) {
			look.vision = vision;
			other.draw("volcano", volcano(), day, 1, true);
			other.draw("desert", poseOf("desert"), day, 2, true);
		}
		look.vision = "none";
		other.dispose();
		expect(own.held()).toEqual({});
	}, 60_000);
});
