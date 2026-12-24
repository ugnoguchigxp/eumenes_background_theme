/**
 * Pictures of the household's finished files, taken in Blender (./look.py), into verification-reports.
 *   bun scripts/household/look.ts sheet [name...]   each from eight sides; a face seen from behind is red
 *   bun scripts/household/look.ts scene [scene...]  as they are met on the walk, the eye 50 mm above the ground
 *   bun scripts/household/look.ts draft [scene...]  the same, small and quick
 */
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { blender, workOf } from "../workshop";
import { scenes } from "./scenes";
import { names, type Name } from "./specs";

const work = workOf("household");
const check = join(work, "check");
const file = (name: string) =>
	join(import.meta.dir, `../../src/parts/household/assets/${name}.glb`);
const [kind, ...asked] = process.argv.slice(2);
if (!kind || !["sheet", "scene", "draft"].includes(kind))
	throw new Error("sheet, scene or draft?");
const draft = kind === "draft";

const boards =
	kind === "sheet"
		? (asked.length ? (asked as Name[]) : names).map((name) => ({
				file: file(name),
			}))
		: [];
const shots =
	kind !== "sheet"
		? Object.entries(scenes)
				.filter(([name]) => !asked.length || asked.includes(name))
				.map(([name, scene]) => ({
					...scene,
					things: scene.things.map((one) => ({ ...one, file: file(one.file) })),
					pixels: draft ? [960, 540] : [1920, 1080],
					views: scene.views.map((view, i) => ({
						...view,
						out: join(check, `${kind}-${name}${i ? `-${i + 1}` : ""}.webp`),
					})),
				}))
				.filter(({ things }) => things.every((one) => existsSync(one.file)))
		: [];

/** Each run has a folder of its own: two may take pictures at the same time. */
const own = join(work, `look-${process.pid}`);
mkdirSync(own, { recursive: true });
const job = join(own, "job.json");
const sizes = join(own, "sizes.json");
/** How many things go into one picture: a graphics card draws none that is over 16384 high. */
const EACH = 20;
const whole = (i: number) => join(own, `sheets-${Math.floor(i / EACH)}.png`);
writeFileSync(
	job,
	JSON.stringify({
		boards: boards.flatMap((_, i) =>
			i % EACH ? [] : [{ things: boards.slice(i, i + EACH), out: whole(i) }],
		),
		shots,
		sizes,
		draft,
		samples: kind === "sheet" ? 20 : 96,
	}),
);
const run = await blender(
	"household",
	join(import.meta.dir, "look.py"),
	[job],
	{
		gigabytes: 12,
		seconds: 1100,
	},
);
console.log(
	run.said ||
		`${boards.length + shots.length} pictures, ${run.seconds.toFixed(0)} s`,
);
if (run.code) process.exit(1);
if (boards.length)
	for (const [i, [name, { box, names: parts }]] of Object.entries(
		JSON.parse(readFileSync(sizes, "utf8")) as Record<
			string,
			{ box: number[]; names: string[] }
		>,
	).entries()) {
		await sharp(whole(i))
			.extract({ left: 0, top: 800 * (i % EACH), width: 2000, height: 800 })
			.webp({ quality: 86 })
			.toFile(join(check, `sheet-${name}.webp`));
		console.log(
			`${name}: ${[0, 1, 2].map((k) => (box[k + 3]! - box[k]!).toFixed(1)).join(" x ")} mm in Blender, from ${box.slice(0, 3)}: ${[...new Set(parts.map((p) => p.replace(/\.\d+$/, "")))].join(", ")}`,
		);
	}
rmSync(own, { recursive: true });
