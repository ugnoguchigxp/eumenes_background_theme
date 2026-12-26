import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { expect, test } from "bun:test";
import ts from "@typescript/typescript6";
import manifest from "../package.json";

/**
 * The parts are what every theme may be put together from (docs/avatar-parts.md). They
 * know nothing of the themes, a theme knows nothing of the others, and what works a shape out needs
 * neither three.js nor a page. The algorithms lie under them all, and know of nothing but one another
 * (docs/algorithms.md). The whole package knows nothing of what is drawn before it.
 *
 * Beside the themes there is what plays a work (docs/play.md): `play` works it out in numbers and words, and the
 * layers after it draw it. No theme reads them, and they read no theme. The studio in which works are made
 * (studio/README.md) reads all of these, and none of them reads it.
 */
const root = resolve(import.meta.dirname, "..");
const src = join(root, "src");
/** The parts' files that draw with three.js. All others work without it. */
const drawing = [
	"birds/load.ts",
	"birds/three.ts",
	"buildings/three.ts",
	"climate/noise-map.ts",
	"climate/three.ts",
	"clouds/sky.ts",
	"compile-ahead.ts",
	"corrosion/three.ts",
	"craft/colony.ts",
	"craft/cruiser.ts",
	"craft/gate.ts",
	"craft/haulers.ts",
	"craft/kit.ts",
	"craft/load.ts",
	"craft/moorings.ts",
	"craft/parts.ts",
	"craft/pictures.ts",
	"craft/ships.ts",
	"craft/station.ts",
	"craft/swarm.ts",
	"craft/three.ts",
	"crags/three.ts",
	"creatures/load.ts",
	"creatures/poses.ts",
	"dunes/three.ts",
	"elements/arcs.ts",
	"elements/sparks.ts",
	"elements/three.ts",
	"floors/three.ts",
	"garden/alive-three.ts",
	"garden/bamboo-three.ts",
	"garden/beyond-three.ts",
	"garden/far-three.ts",
	"garden/flocks.ts",
	"garden/grove-three.ts",
	"garden/lamps.ts",
	"garden/low-three.ts",
	"garden/pond-three.ts",
	"garden/shrubs-three.ts",
	"garden/smoke-three.ts",
	"garden/surfaces.ts",
	"garden/things.ts",
	"garden/three.ts",
	"garden/tour-three.ts",
	"grass/atlas.ts",
	"grass/mat.ts",
	"grass/three.ts",
	"grass/uniforms.ts",
	"grounds/shape.ts",
	"hangar/floors.ts",
	"hangar/load.ts",
	"hangar/space.ts",
	"hangar/three.ts",
	"household/read.ts",
	"manhattan/three.ts",
	"megacity/three.ts",
	"mist/three.ts",
	"models/morph.ts",
	"models/read.ts",
	"mountains/three.ts",
	"outside/three.ts",
	"paths/three.ts",
	"post.ts",
	"ringtown/bubbles.ts",
	"ringtown/buoy.ts",
	"ringtown/fishes-three.ts",
	"ringtown/gathered.ts",
	"ringtown/grove.ts",
	"ringtown/outside-three.ts",
	"ringtown/ponds.ts",
	"ringtown/sprinkle.ts",
	"ringtown/three.ts",
	"ringtown/turf.ts",
	"rocks/three.ts",
	"shoal/three.ts",
	"sky/half.ts",
	"sky/three.ts",
	"steamtown/airship.ts",
	"steamtown/orbs.ts",
	"steamtown/three.ts",
	"streams/three.ts",
	"sun-shadows.ts",
	"town/company.ts",
	"town/feet.ts",
	"town/props.ts",
	"town/steam.ts",
	"town/strip.ts",
	"town/town.ts",
	"trains/three.ts",
	"trees/bark.ts",
	"trees/close.ts",
	"trees/impostor.ts",
	"trees/kit.ts",
	"trees/shed-three.ts",
	"trees/sprays.ts",
	"undergrowth/atlas.ts",
	"undergrowth/three.ts",
	"vision/blocks-three.ts",
	"vision/boards.ts",
	"vision/fire-three.ts",
	"vision/manga-three.ts",
	"vision/metal-three.ts",
	"vision/three.ts",
	"waters/open.ts",
	"waters/three.ts",
	"weather/glass-drops.ts",
	"weather/precipitation.ts",
	"weather/three.ts",
	"woodland/canopy.ts",
	"woodland/shafts.ts",
	"works/three.ts",
];

const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
	(path) => path.endsWith(".ts"),
);
/** The part or the theme a file belongs to; a file right among the parts belongs to all of them. */
const home = (path: string) => path.split("/").slice(0, 2).join("/");
const isPart = (path: string) => path.startsWith("parts/");
const isAlgorithm = (path: string) => path.startsWith("algorithms/");
/** A place that can be seen from anywhere in it: themes go through it, and stages are cut out of it. */
const isPlace = (path: string) => path.startsWith("places/");
/** Things that are made by a function (docs/things.md): numbers and names, for whoever draws them. */
const isThing = (path: string) => path.startsWith("things/");
/** Spells that are cast on a stage or in any other scene (docs/spells.md): they draw themselves. */
const isSpell = (path: string) => path.startsWith("spells/");
/** What each layer that plays a script may read besides itself. */
const playing: Record<string, RegExp> = {
	play: /^(algorithms\/|zod$)/,
	player: /^((play|parts)(\/|$)|three(\/|$))/,
	// (Of `play` and `player` only types: see below.)
	props: /^((play|player|parts|things|algorithms)(\/|$)|three(\/|$))/,
	stages:
		/^((play|player|places|parts|things|algorithms|rooms)(\/|$)|three(\/|$))/,
	rooms: /^((algorithms|things)(\/|$)|parts\/rooms\/kinds$)/,
};
const layerOf = (path: string) => path.split("/")[0]!;
const plays = (path: string) => layerOf(path) in playing;
/** A stage or a thing on it: they know nothing of one another. */
const drawn = (path: string) => ["stages", "props"].includes(layerOf(path));
/** Literal module names and, in src, asset paths used by the file. */
function specifiers(path: string, assets = false) {
	const source = readFileSync(path, "utf8");
	const names: string[] = [];
	function read(node: ts.Node | undefined) {
		if (node && ts.isStringLiteralLike(node)) names.push(node.text);
	}
	function visit(node: ts.Node) {
		if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
			read(node.moduleSpecifier);
		} else if (ts.isCallExpression(node)) {
			const call = node.expression;
			if (
				call.kind === ts.SyntaxKind.ImportKeyword ||
				(ts.isIdentifier(call) && call.text === "mock")
			) {
				read(node.arguments[0]);
			}
		} else if (
			ts.isImportTypeNode(node) &&
			ts.isLiteralTypeNode(node.argument)
		) {
			read(node.argument.literal);
		} else if (
			assets &&
			ts.isNewExpression(node) &&
			ts.isIdentifier(node.expression) &&
			node.expression.text === "URL"
		) {
			read(node.arguments?.[0]);
		}
		ts.forEachChild(node, visit);
	}
	visit(ts.createSourceFile(path, source, ts.ScriptTarget.Latest));
	return names;
}

const dependencies = new Map<string, string[]>();
/** What a source file imports or fetches, as paths from src or package names. */
function imports(path: string) {
	const cached = dependencies.get(path);
	if (cached) return cached;
	const found = specifiers(join(src, path), true).map((name) =>
		name.startsWith(".")
			? relative(src, resolve(src, dirname(path), name))
			: name,
	);
	dependencies.set(path, found);
	return found;
}
const isThree = (name: string) => /^three(\/|$)/.test(name);

test("there are algorithms, parts, places and themes, what plays a script, and what a test may ask for", () => {
	expect(readdirSync(src).sort()).toEqual(
		[
			"algorithms",
			"parts",
			"places",
			"spells",
			...Object.keys(playing),
			"testing.ts",
			"themes",
			"things",
		].sort(),
	);
});

test("a thing reads only algorithms, what the things share, and the names of the stuffs", () => {
	const found = files.filter(isThing).flatMap((path) =>
		imports(path)
			.filter(
				(to) =>
					!isAlgorithm(to) &&
					!to.startsWith("things/kit/") &&
					to !== "parts/household/kinds",
			)
			.map((to) => `${path} -> ${to}`),
	);
	expect(found).toEqual([]);
	expect(
		files
			.filter(isThing)
			.filter((path) =>
				/\bimport\s+(?!type\b)[^;]*?from\s*"(\.\.\/)+parts\//.test(
					readFileSync(join(src, path), "utf8"),
				),
			),
	).toEqual([]);
});

test("a spell reads only algorithms, parts, three.js and what the spells share, and their plans nothing that draws", () => {
	const found = files.filter(isSpell).flatMap((path) =>
		imports(path)
			.filter(
				(to) =>
					!isAlgorithm(to) &&
					(path === "spells/plans.ts" ||
						(!isPart(to) &&
							!isThree(to) &&
							!to.startsWith("spells/kit/") &&
							to !== "spells/plans")),
			)
			.map((to) => `${path} -> ${to}`),
	);
	expect(found).toEqual([]);
});

test("each layer that plays a script reads only what it may, and what is drawn no more of the others than their types", () => {
	const found = files.filter(plays).flatMap((path) =>
		imports(path)
			.filter((to) =>
				layerOf(to) === layerOf(path)
					? drawn(path) &&
						// (What lies right in the layer is for all of them.)
						to.split("/").length > 2 &&
						home(to) !== home(path)
					: !playing[layerOf(path)]!.test(to),
			)
			.map((to) => `${path} -> ${to}`),
	);
	expect(found).toEqual([]);
	const values = files
		.filter(drawn)
		.filter((path) =>
			/\bimport\s+(?!type\b)[^;]*?from\s*"(\.\.\/)+(play|player)["/]/.test(
				readFileSync(join(src, path), "utf8"),
			),
		);
	expect(values).toEqual([]);
	expect(
		files
			.filter((path) => layerOf(path) === "rooms")
			.filter((path) =>
				/\bimport\s+(?!type\b)[^;]*?from\s*"(\.\.\/)+parts\//.test(
					readFileSync(join(src, path), "utf8"),
				),
			),
	).toEqual([]);
});

test("an algorithm reads only algorithms, a part those and parts, a place only itself and both, a theme places too, and nothing but three.js from outside", () => {
	const found = files
		.filter(
			(path) =>
				path !== "testing.ts" &&
				!plays(path) &&
				!isThing(path) &&
				!isSpell(path),
		)
		.flatMap((path) =>
			imports(path)
				.filter(
					(to) =>
						!isAlgorithm(to) &&
						(isAlgorithm(path) ||
							(!isThree(to) &&
								!isPart(to) &&
								(isPart(path) ||
									(home(to) !== home(path) &&
										(isPlace(path) || !isPlace(to)))))),
				)
				.map((to) => `${path} -> ${to}`),
		);
	expect(found).toEqual([]);
	expect(files.filter((path) => imports(path).includes("testing"))).toEqual([]);
});

test("its tests and its own pages stay within the package and out of the studio, and name every package they need", () => {
	const named = Object.keys(manifest.devDependencies);
	const found = ["test", "browser", "scripts"].flatMap((folder) =>
		readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
			.filter((path) => path.endsWith(".ts"))
			.flatMap((path) =>
				specifiers(join(root, folder, path))
					.filter((to) =>
						to.startsWith(".")
							? /^(\.\.|studio)(\/|$)/.test(
									relative(root, resolve(root, folder, dirname(path), to)),
								)
							: to !== "bun" &&
								!/^(node|bun):/.test(to) &&
								!named.some((name) => to === name || to.startsWith(`${name}/`)),
					)
					.map((to) => `${folder}/${path} -> ${to}`),
			),
	);
	expect(found).toEqual([]);
});

test("every entry the package names is there", () => {
	const themes = readdirSync(join(src, "themes"));
	const entries = Object.values(manifest.exports)
		.flatMap((entry) =>
			typeof entry === "string" ? [entry] : Object.values(entry),
		)
		.flatMap((path) =>
			path.includes("*")
				? themes.map((name) => path.replace("*", name))
				: [path],
		);
	expect(entries.filter((path) => !existsSync(join(root, path)))).toEqual([]);
	// Playwright reads this one on Node, which takes no TypeScript out of an installed package.
	expect(manifest.exports["./testing/files"].default).toEndWith(".js");
	expect(
		entries.filter(
			(path) =>
				!manifest.files.some(
					(kept) => path === `./${kept}` || path.startsWith(`./${kept}/`),
				),
		),
	).toEqual([]);
});

const towns = ["megacity", "steamtown", "ringtown", "hangar"];
test("a town reads no other town, and what the towns share reads none", () => {
	const found = files.filter(isPart).flatMap((path) =>
		imports(path)
			.filter((to) => {
				const read = to.split("/")[1]!;
				return (
					to.startsWith("parts/") &&
					towns.includes(read) &&
					read !== path.split("/")[1]
				);
			})
			.map((to) => `${path} -> ${to}`),
	);
	expect(found).toEqual([]);
});

test("only the parts' drawing files need three.js", () => {
	const found = files.filter(
		(path) => isPart(path) && imports(path).some(isThree),
	);
	expect(found.sort()).toEqual(drawing.map((path) => `parts/${path}`));
});

test("what the algorithms, the things, the spells, the parts and a script's playing work out does not hang on chance or on the hour", () => {
	const found = files.filter(
		(path) =>
			(isAlgorithm(path) ||
				isThing(path) ||
				isSpell(path) ||
				plays(path) ||
				(isPart(path) && !drawing.includes(path.slice("parts/".length)))) &&
			/Math\.random|Date\.now|performance\.now/.test(
				readFileSync(join(src, path), "utf8"),
			),
	);
	expect(found).toEqual([]);
});
