import { afterAll, beforeAll, expect, test } from "bun:test";
import { BoxGeometry, Matrix4, Mesh, Vector3, type WebGLRenderer } from "three";
import { atmosphere, inputsOf } from "../src/parts/climate/atmosphere";
import type { SceneryChoice } from "../src/parts/climate/choice";
import { MASSIF } from "../src/algorithms/mountain";
import { mapsOf } from "../src/parts/mountains/maps";
import { AROUND, bands, UP } from "../src/parts/mountains/skyline";
import { closeTreeStock, type TreeStock } from "../src/parts/trees/stock";
import { sceneNames, scenes } from "../src/places/nature/kinds";
import { APART, islandAt } from "../src/places/nature/islands";
import { createLand } from "../src/places/nature/land";
import { createRoute, type Visit } from "../src/places/nature/route";
import { createNatureScene } from "../src/places/nature/scene";
import { natureWay } from "../src/themes/walk/nature-way";
import { createWalkRenderer } from "../src/themes/walk/renderer";
import { AHEAD, createWalkShadows } from "../src/places/nature/shadows";
import { createWalker } from "../src/parts/walking/walker";
import { standIn, type Draw, type FakeCard } from "./stand-ins";

/**
 * The scenes by turns, those looked at first, so that one picture's surroundings serve the next; the pass with
 * the tunnel comes some two kilometres on.
 */
const first = ["woods", "stream", "pond", "ridge", "waterfall"] as const;
const rest = sceneNames.filter(
	(name) => !(first as readonly string[]).includes(name) && name !== "pass",
);
const script = [
	...first,
	...rest,
	...first,
	...rest.slice(0, 4),
	"pass" as const,
].map((scene) => ({
	scene,
	// (The woods of birches first, the ridge over its sea of clouds, the pass through its tunnel.)
	unique: scenes[scene].uniques[scene === "pass" ? 1 : 0],
	dress: scenes[scene].dresses[scene === "woods" ? 2 : 0],
}));

const sky = (choice: Partial<SceneryChoice>, month = 5) =>
	atmosphere(
		inputsOf(new Date(2026, month, 15, 12), {
			time: "day",
			season: "summer",
			weather: "clear",
			...choice,
		}),
	);
const day = sky({});
const RAIN = "uniform float uRain;\nuniform float uTunnel;";
const SNOW = "uniform float uSnow;";

/** The big mountains take half a minute to wear down: flat ones are sent in their place. */
let mountainsFail = false;
let page: ReturnType<typeof standIn>;
let renderer: WebGLRenderer;
let card: FakeCard;
let trees: TreeStock;
/** The trees still being grown: they need the page's canvases. */
const growing: Promise<void>[] = [];
/** What the card holds before any scene: three's own. */
let bare: ReturnType<FakeCard["held"]>;

beforeAll(async () => {
	page = standIn({
		"mountain-worker": (({
			index,
			order,
		}: {
			index: number;
			order: { cells: number };
		}) => {
			if (mountainsFail) throw new Error("No mountains");
			const height = new Float32Array(order.cells ** 2);
			return {
				index,
				made: mapsOf({ cells: order.cells, metres: MASSIF, height }),
			};
		}) as never,
		"skyline-worker": (({ index }: { index: number }) => ({
			index,
			made: new Uint8Array(AROUND * UP * 4 * bands.length),
		})) as never,
	});
	renderer = createWalkRenderer(document.createElement("canvas"));
	card = page.cards[0]!;
	bare = card.held();
	const stock = await closeTreeStock([]);
	trees = {
		...stock,
		grow(models) {
			const grown = stock.grow(models);
			growing.push(grown);
			return grown;
		},
	};
	walk = makeWalk();
}, 180_000);

afterAll(async () => {
	await Promise.all(growing);
	renderer.dispose();
	page.restore();
}, 180_000);

const wait = async (enough: () => boolean) => {
	const begun = performance.now();
	while (!enough()) {
		// (Far longer than it takes, for a loaded machine.)
		if (performance.now() - begun > 150_000) throw new Error("Not there");
		await new Promise((resume) => setTimeout(resume, 2));
	}
};

/** What one sees `s` metres along the way through `land`. */
const from = (land: ReturnType<typeof createLand>, s: number) =>
	createWalker(natureWay(land), s).pose(0, true);

/** A walk's picture of the scripted land, raised, and what can be asked of it. */
let walk: ReturnType<typeof makeWalk>;
function makeWalk() {
	const land = createLand(createRoute(3, script));
	const scene = createNatureScene(renderer, land, trees, { vision: "none" });
	scene.resize(160.4, 90, 1);
	const visits = land.route.between(0, 2700);
	/** The `nth` scene of a kind along the way. */
	const visit = (name: string, nth = 0) =>
		visits.filter((v) => v.scene === name)[nth]!;
	const middle = ({ from, to }: Visit) => (from + to) / 2;
	/** One picture from `s` metres along: what was drawn for it. */
	const picture = (s: number, light = day, to = scene) => {
		const pose = from(land, s);
		const before = card.draws.length;
		to.draw(pose, s / 2, light, true);
		const draws = card.draws.slice(before);
		const uniform = (name: string) =>
			draws
				.findLast((d) => d.program.uniforms.has(name))
				?.program.uniforms.get(name);
		return {
			draws,
			pose,
			/** Whether a shader with `text` in it drew. */
			has: (text: string) => draws.some((d) => written(d, text)),
			/** What a number of a program of this picture stood at. */
			value: (name: string) => uniform(name) as number,
			/** The same for one of several numbers. */
			values: (name: string) => uniform(name) as number[],
		};
	};
	return { land, scene, visit, middle, picture };
}
const written = ({ program }: Draw, text: string) =>
	program.shaders.some(({ source }) => source.includes(text));

test("trees close over the way in the woods, throw shadows by day, and let shafts of light through", async () => {
	const { visit, middle, picture } = walk;
	const woods = middle(visit("woods"));
	// The kinds of tree that grow there are asked for when first seen.
	picture(woods);
	await Promise.all(growing);
	const noon = picture(woods);
	expect(noon.draws.filter((d) => d.into === null).length).toBeGreaterThan(0);
	expect(noon.value("uShaded")).toBeGreaterThan(0.5);
	expect(noon.value("uShadowStrength")).toBeGreaterThan(0.5);
	expect(noon.has("uAir")).toBe(true);
	// Near ones are built whole, those further off are cards.
	expect(noon.has("aTree")).toBe(true);
	expect(noon.has("uCardGone")).toBe(true);
	// The brook's water, the fall's spray, bare rock and the path are there with them.
	for (const part of ["aRoad", "aFoam", "aPuff", "aRock"])
		expect([part, noon.has(part)]).toEqual([part, true]);

	const night = picture(woods, sky({ time: "midnight" }));
	expect(night.value("uShadowStrength")).toBe(0);
	expect(night.has("uAir")).toBe(false);
	expect(night.draws.length).toBeLessThan(noon.draws.length);
}, 180_000);

test("rain and snow are drawn over the picture, and lie on the land", () => {
	const { visit, middle, picture } = walk;
	const at = middle(visit("woods"));
	const rain = picture(at, sky({ weather: "rain" }));
	expect(rain.value("uRain")).toBeGreaterThan(0.01);
	expect(rain.has(RAIN)).toBe(true);
	expect(rain.has(SNOW)).toBe(false);
	const snow = picture(at, sky({ season: "winter", weather: "snow" }, 0));
	expect(snow.has(SNOW)).toBe(true);
	expect(snow.value("uCover")).toBeGreaterThan(0);
	const clear = picture(at);
	expect(clear.has(SNOW) || clear.has(RAIN)).toBe(false);
	expect(clear.value("uCover")).toBe(0);
}, 180_000);

test("bare birches in winter let in the light that summer's leaves shut out", () => {
	const { visit, middle, picture } = walk;
	const at = middle(visit("woods"));
	// (A program holds what it was set to last: each picture is read before the next.)
	const summer = picture(at).value("uShaded");
	expect(summer).toBeGreaterThan(0.5);
	const winter = picture(at, sky({ season: "winter" }, 0));
	expect(winter.value("uShaded")).toBeLessThan(summer - 0.3);
	const autumn = picture(at, sky({ season: "autumn" }, 10));
	expect(autumn.value("uAutumn")).toBeGreaterThan(0);
}, 180_000);

test("a pond has still water over its bed, and there the sky is open overhead", () => {
	const { visit, middle, picture, land } = walk;
	const at = middle(visit("pond"));
	const pond = picture(at);
	// Water that lies over the ground, unlike the sea's, which has holes for the finer rings.
	expect(
		pond.draws.some((d) => written(d, "aSea") && !written(d, "#define HOLED")),
	).toBe(true);
	expect(pond.has("uAir")).toBe(false);
	// So far the walk's origin has not had to move.
	expect(land.route.at(at).x).toBeLessThan(1500);
	expect(pond.values("uBase")).toEqual([0, 0]);
}, 180_000);

test("over the valley a sea of clouds is seen from the ridge", () => {
	const { visit, middle, picture, scene } = walk;
	expect(visit("ridge").unique).toBe("seaOfClouds");
	const ridge = picture(middle(visit("ridge")));
	expect(ridge.has("uCloudSea")).toBe(true);
	expect(ridge.values("uCloudy")[0]).toBeGreaterThan(0.9);
	expect(scene.kept.scenes).toBeLessThan(9);
}, 180_000);

test("in the tunnel little of the sky's light is left and no rain falls; so far on, the origin has moved", () => {
	const { visit, picture, land, scene } = walk;
	const pass = visit("pass");
	expect(pass.unique).toBe("stoneTunnel");
	const { lid } = land.plan(pass);
	const inside = (lid!.from + lid!.to) / 2;
	const rainy = sky({ weather: "rain" });
	const under = picture(inside, rainy);
	expect(under.has(RAIN)).toBe(false);
	const dim = under.values("uSkyAmbient").reduce((a, b) => a + b);
	const out = picture(pass.from + 2, rainy);
	expect(out.has(RAIN)).toBe(true);
	expect(out.values("uSkyAmbient").reduce((a, b) => a + b)).toBeGreaterThan(
		dim,
	);

	const base = out.values("uBase");
	expect(Math.hypot(...base)).toBeGreaterThan(1500);
	// The eye is drawn near the new origin, not kilometres off it.
	expect(Math.abs(out.pose.eye[0] - base[0]!)).toBeLessThan(1500);
	// What lies far behind has been let go.
	expect(scene.kept.scenes).toBeLessThan(9);
}, 180_000);

test("another land is begun afresh, and what was being made of the one before is left", async () => {
	const { scene } = walk;
	const next = createLand(createRoute(9));
	scene.restart(next);
	expect(scene.ready).toBe(false);
	expect(scene.kept).toEqual({ tiles: 0, scenes: 0 });
	let woken = 0;
	let failed = 0;
	scene.raise(
		() => woken++,
		() => failed++,
		day,
		from(next, 60),
	);
	scene.restart(createLand(createRoute(11)));
	// The far mountains still wake the loop when they are there; nothing of the left land is made.
	await wait(() => woken > 0);
	expect([failed, scene.ready, scene.kept.tiles]).toEqual([0, false, 0]);
}, 180_000);

test("disposed of, it gives what it made back to the card", async () => {
	await Promise.all(growing);
	walk.scene.dispose();
	expect(walk.scene.kept).toEqual({ tiles: 0, scenes: 0 });
	const held = card.held();
	expect(held.Program).toBe(bare.Program);
	expect(held.VertexArray).toBeUndefined();
	expect(held.Buffer).toBeUndefined();
	expect(held.Texture).toBe(bare.Texture);
}, 180_000);

test("disposed of while it is being made, it is never said to be ready", async () => {
	const land = createLand(createRoute(5));
	const scene = createNatureScene(renderer, land, trees);
	let done = 0;
	let failed = 0;
	scene.raise(
		() => done++,
		() => failed++,
		day,
		from(land, 50),
	);
	scene.dispose();
	await new Promise((resume) => setTimeout(resume, 100));
	expect([done, failed, scene.ready]).toEqual([0, 0, false]);
}, 180_000);

test("without its mountains the land is reported as not to be had", async () => {
	mountainsFail = true;
	const land = createLand(createRoute(5));
	const scene = createNatureScene(renderer, land, trees);
	let done = 0;
	let failed = 0;
	scene.raise(
		() => done++,
		() => failed++,
		day,
		from(land, 50),
	);
	await wait(() => failed > 0);
	expect([done, failed, scene.ready]).toEqual([0, 1, false]);
	scene.dispose();
	mountainsFail = false;
}, 180_000);

test("what stands near throws its shadow into the map, and no longer once it is left behind", () => {
	const shared = {
		uShadowMap: { value: null },
		uShadowMatrix: { value: new Matrix4() },
		uShadowStrength: { value: 0 },
	};
	const shadows = createWalkShadows(renderer, shared, []);
	const rock = new Mesh(new BoxGeometry());
	const hidden = new Mesh(new BoxGeometry());
	hidden.visible = false;
	const eye = new Vector3(0, 2, 0);
	const forward = new Vector3(1, 0, 0);
	const thrown = (near: Mesh[], light = day) => {
		const before = card.draws.length;
		shadows.update(eye, forward, [0, 0], light, near);
		return card.draws.length - before;
	};
	rock.position.set(AHEAD, 0, 0);
	expect(thrown([rock, hidden])).toBe(1);
	expect(shared.uShadowStrength.value).toBeGreaterThan(0);
	// The same fixture again is not put in twice.
	expect(thrown([rock, hidden])).toBe(1);
	hidden.visible = true;
	hidden.position.set(AHEAD, 0, 2);
	expect(thrown([rock, hidden])).toBe(2);
	expect(thrown([hidden])).toBe(1);
	expect(thrown([rock, hidden], sky({ time: "midnight" }))).toBe(0);
	expect(shared.uShadowStrength.value).toBe(0);
	shadows.dispose();
	for (const { geometry } of [rock, hidden]) geometry.dispose();
});

test("islands lie out at sea, beyond the shore, and none off an inland coast", () => {
	const sea = createLand(createRoute(3, "seaside"));
	const off = Array.from({ length: 30 }, (_, n) => islandAt(sea, n)).filter(
		(island) => island !== undefined,
	);
	expect(off.length).toBeGreaterThan(3);
	for (const { x, z, position, index } of off) {
		const { side, shore, sea: much } = sea.viewsAt(x);
		expect(much).toBeGreaterThan(0.9);
		expect(z * side).toBeGreaterThan(shore);
		const heights = position.filter((_, k) => k % 3 === 1);
		// Sheer out of the water: its rim lies under it, its middle well over.
		expect(Math.min(...heights)).toBeLessThan(0);
		expect(Math.max(...heights)).toBeGreaterThan(10);
		expect(Math.max(...index)).toBeLessThan(position.length / 3);
		// The same island is there the next time.
		expect(islandAt(sea, Math.floor(x / APART))!.z).toBe(z);
	}
	const inland = createLand(createRoute(3, "mountain"));
	for (let n = 0; n < 30; n++) expect(islandAt(inland, n)).toBeUndefined();
});
