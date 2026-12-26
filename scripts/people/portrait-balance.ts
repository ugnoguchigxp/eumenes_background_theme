/** Measure left/right differences on a single frontal still. No photo is stored. */
import { join } from "node:path";
import { z } from "zod";
import { type PortraitCard, portraitCard } from "./portrait-card";

const point = z.tuple([z.number(), z.number()]);
const ring = z.array(point).min(4);
const marks = z.object({
	eyes: z.tuple([ring, ring]),
	brows: z.tuple([ring, ring]),
	lips: ring,
	yaw: z.number().optional(),
	confidence: z.number().optional(),
});
type Point = z.infer<typeof point>;
const average = (values: number[]) =>
	values.reduce((a, b) => a + b, 0) / values.length;
const centre = (points: Point[]): Point => [
	average(points.map((p) => p[0])),
	average(points.map((p) => p[1])),
];
const ordered = (sets: Point[][]) =>
	[...sets].sort((a, b) => centre(a)[0] - centre(b)[0]) as [Point[], Point[]];
const ends = (points: Point[], x: (p: Point) => number) => {
	const sorted = [...points].sort((a, b) => x(a) - x(b));
	return [sorted[0]!, sorted.at(-1)!] as const;
};

/** Points run around each feature, x to the right and y up in the image. */
export function measureBalance(
	raw: unknown,
): NonNullable<PortraitCard["balance"]> {
	const { eyes, brows, lips, yaw, confidence } = marks.parse(raw);
	const [left, right] = ordered(eyes);
	const [a, b] = [left, right].map((eye) =>
		centre([...ends(eye, (p) => p[0])]),
	) as [Point, Point];
	const dx = b[0] - a[0],
		dy = b[1] - a[1];
	const distance = Math.hypot(dx, dy);
	if (
		distance < 30 ||
		dx < 0.85 * distance ||
		Math.abs(yaw ?? 0) > 0.32 ||
		(confidence ?? 1) < 0.8
	)
		throw new Error("Use a larger, near-frontal single face");
	// Remove roll and scale using the line through the midpoints of the eye corners.
	const x = ([u, v]: Point) =>
		((u - a[0]) * dx + (v - a[1]) * dy) / (distance * distance);
	const y = ([u, v]: Point) =>
		((v - a[1]) * dx - (u - a[0]) * dy) / (distance * distance);
	// Area divided by width squared is insensitive to the slope of each eyelid.
	function aperture(eye: Point[]) {
		const [i, j] = ends(eye, x);
		const width = x(j) - x(i);
		if (width < 0.22 || width > 0.75) throw new Error("Unclear eye corners");
		const area = eye.reduce((sum, p, k) => {
			const q = eye[(k + 1) % eye.length]!;
			return sum + x(p) * y(q) - x(q) * y(p);
		}, 0);
		return Math.abs(area) / (2 * width * width);
	}
	const l = aperture(left),
		r = aperture(right);
	if (Math.min(l, r) < 0.035)
		throw new Error("Use a picture with both eyes open");
	const [browL, browR] = ordered(brows);
	const [cornerL, cornerR] = ends(lips, x);
	if (x(cornerR) - x(cornerL) < 0.25) throw new Error("Unclear lip corners");
	// One step raises one side and lowers the other. Round small differences to even.
	const level = (v: number) =>
		(["left", "slightLeft", "even", "slightRight", "right"] as const)[
			2 + Math.sign(v) * Math.min(2, Math.round(2 * Math.abs(v)))
		]!;
	return {
		widerEye: level((r - l) / (r + l) / 0.22),
		higherBrow: level((y(centre(browR)) - y(centre(browL))) / 0.1),
		higherCorner: level((y(cornerR) - y(cornerL)) / 0.1),
	};
}

export async function readBalance(path: string) {
	if (path.endsWith(".json"))
		return measureBalance(await Bun.file(path).json());
	const run = Bun.spawn(["swift", join(import.meta.dir, "landmarks.swift")], {
		stdin: path === "-" ? Bun.stdin : Bun.file(path),
		stdout: "pipe",
		stderr: "inherit",
	});
	const text = await new Response(run.stdout).text();
	if (await run.exited) throw new Error("Could not extract facial landmarks");
	return measureBalance(JSON.parse(text));
}

if (import.meta.main) {
	const [file, card] = process.argv.slice(2);
	if (!file)
		throw new Error(
			"Supply a photo or landmarks.json, optionally followed by a card.json",
		);
	const balance = await readBalance(file);
	const result = card
		? { ...portraitCard.parse(await Bun.file(card).json()), balance }
		: { balance };
	console.log(JSON.stringify(result, null, 2));
}
