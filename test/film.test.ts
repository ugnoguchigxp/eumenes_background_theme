import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { Quaternion, Vector3 } from "three";
import { keyframes, rotations, loop, simulation } from "../film/animation";
import { guide, guides, catalog } from "../scripts/film/catalog";
import { plan, moments, interval, sampleAt } from "../scripts/film/clock";
import { root } from "../scripts/film/build";
import { motion } from "../works/autumn-train/motion";
import edit from "../examples/film/edit/main";

const format = { fps: 30, size: [1920, 1080] as const, duration: 15, seed: 2 };
test("film samples decimal time without rounding across a frame boundary", () => {
	const p = plan(format);
	expect(p.total).toBe(450);
	expect(moments(p, { at: "7.5,0,7.50,14.999", last: true })).toEqual([
		225, 0, 449,
	]);
	expect(interval(p, "5", "10")).toEqual({ first: 150, end: 300 });
	expect(interval(p, "0.01", "0.1")).toEqual({ first: 1, end: 3 });
	expect(moments(plan({ ...format, fps: 100 }), { at: "0.29" })).toEqual([29]);
	expect(
		moments(plan({ ...format, duration: 0.26 }), { every: "0.05", last: true }),
	).toEqual([0, 1, 3, 4, 6, 7]);
	expect(
		moments(plan({ ...format, duration: 0.249 }), { every: "0.05" }),
	).toEqual([0, 1, 3, 4, 6]);
	expect(() => interval(p, "0.01", "0.02")).toThrow();
	expect(() => interval(p, "15", "16")).toThrow();
	expect(() => moments(p, { at: "15" })).toThrow();
	expect(() => moments(p, { at: "-1" })).toThrow();
	expect(() => moments(p, { every: "0.01" })).toThrow();
	const half = plan({ ...format, duration: 0.05 });
	expect(half.total).toBe(2);
	expect(() => moments(half, { at: "0.05" })).toThrow();
	expect(() => interval(half, "0", "0.051")).toThrow();
	expect(interval(half, "0", "0.05")).toEqual({ first: 0, end: 2 });
});
test("film edits use whole frames, unique names and exact sample boundaries", () => {
	expect(plan(edit).total).toBe(240);
	expect(() =>
		plan({ ...edit, cuts: [...edit.cuts, edit.cuts[0]!] }),
	).toThrow();
	expect(() => plan({ ...edit, cuts: [] })).toThrow();
	expect(() => plan({ ...format, seed: 1.2 })).toThrow();
	expect(() => plan({ ...format, size: [0, 2] })).toThrow();
	expect(() => plan({ ...format, fps: 0 })).toThrow();
	expect(sampleAt(225, 30)).toBe(360000);
	expect(sampleAt(1, 29)).toBe(1655);
	expect(sampleAt(29, 29)).toBe(48000);
});
test("film actions follow the local time, including a rewind into an earlier integration snapshot", () => {
	const keys = [
		[1, 2],
		[3, 6],
	] as const;
	expect(keyframes(keys)(1.5)).toBe(2.625);
	expect(keyframes(keys, "linear")(1.5)).toBe(3);
	expect(keyframes(keys, "hold")(2.99)).toBe(2);
	expect(keyframes(keys, "hold")(3)).toBe(6);
	expect(() =>
		keyframes([
			[0, 2],
			[0, 4],
		]),
	).toThrow();
	const y = new Vector3(0, 1, 0);
	const end = new Quaternion().setFromAxisAngle(y, Math.PI);
	const spin = rotations([
		[0, new Quaternion()],
		[2, end],
	]);
	expect(spin(1).angleTo(end)).toBeCloseTo(Math.PI / 2);
	spin(2).identity();
	expect(spin(2).angleTo(end)).toBeCloseTo(0);
	expect(loop(-0.25, 2)).toBe(1.75);
	expect(() => loop(0, 0)).toThrow();
	const fall = () =>
		simulation({ h: 2, v: 0 }, 120, (s, dt) => {
			s.v -= 9.8 * dt;
			s.h += s.v * dt;
		});
	const seek = fall();
	seek(3.8).v = 73;
	for (const t of [0, 3.3, 1.7, 2, 4.6]) expect(seek(t)).toEqual(fall()(t));
	expect(motion(5).turn).toBe(0);
	expect(motion(6.8).turn).toBe(1);
	expect(motion(7).smile).toBe(0);
	expect(motion(8).push).toBe(0);
	expect(motion(9).smile).toBeGreaterThan(0.9);
});
test("film discovery points to actual examples, skills and local reference documents", () => {
	const skills = guides();
	expect(skills.length).toBeGreaterThanOrEqual(19);
	for (const skill of skills) {
		const { body, path } = guide(skill.name);
		for (const [, ref] of body.matchAll(/\]\((references\/[^)]+)\)/g))
			expect(existsSync(resolve(root, dirname(path), ref!)), ref).toBe(true);
		for (const [, file] of body.matchAll(
			/(?:\x60| )((?:scripts|src|film|docs|test|browser|works|examples)\/[\w/.-]+\.(?:ts|md|json))\b/g,
		))
			expect(existsSync(resolve(root, file!)), file).toBe(true);
	}
	expect(() => guide("../AGENTS.md")).toThrow();
	const mug = catalog("things/mug").find((a) => a.name === "things/mug")!;
	expect(mug.command).toBe("bun run film sample things/mug");
	expect(mug.usage).toContain("examples/film/cup/main.ts");
	expect(catalog("railway").map((c) => c.source)).toContain(
		"src/places/railway/scene.ts",
	);
	expect(catalog("reflection").map((c) => c.source)).toContain(
		"works/autumn-train/reflection.ts",
	);
});
test("distribution never reads filmmaking code, and films never read the Studio", () => {
	const bad: string[] = [];
	const transpiler = new Bun.Transpiler({ loader: "ts" });
	for (const prefix of [
		"src",
		"film",
		"scripts/film",
		"examples/film",
		"works/autumn-train",
	]) {
		for (const file of new Bun.Glob(prefix + "/**/*.ts").scanSync({
			cwd: root,
		})) {
			const path = resolve(root, file);
			const imports = transpiler.scanImports(readFileSync(path, "utf8"));
			for (const item of imports) {
				const dep = relative(root, resolve(dirname(path), item.path));
				if (
					dep.startsWith("studio/") ||
					(prefix === "src" &&
						/^(?:film|scripts\/film|works|examples)\//.test(dep)) ||
					(prefix === "film" && /^(?:works|examples|scripts\/film)\//.test(dep))
				)
					bad.push(file + " -> " + dep);
			}
		}
	}
	expect(bad).toEqual([]);
});
