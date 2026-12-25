import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "bun:test";

it("builds identical production assets regardless of the runtime NODE_ENV", () => {
	const root = mkdtempSync(path.join(tmpdir(), "studio-build-contract-"));
	try {
		const built = (nodeEnv: string): Record<string, string> => {
			const out = path.join(root, nodeEnv);
			const result = spawnSync("bun", ["run", "build:web", "--outDir", out], {
				env: { ...process.env, NODE_ENV: nodeEnv },
				encoding: "utf8",
			});
			expect(result.status, result.stderr).toBe(0);
			const assets = path.join(out, "assets");
			const files = Object.fromEntries(
				readdirSync(assets)
					.sort()
					.map((name) => [name, readFileSync(path.join(assets, name), "utf8")]),
			);
			const index = readFileSync(path.join(out, "index.html"), "utf8");
			const assetLinks = [
				...index.matchAll(/(?:src|href)="\/assets\/([^"]+)"/g),
			];
			expect(assetLinks.some(([, file]) => file!.endsWith(".js"))).toBe(true);
			expect(assetLinks.some(([, file]) => file!.endsWith(".css"))).toBe(true);
			for (const [, file] of assetLinks) expect(files[file!]).toBeDefined();
			return { ...files, "index.html": index };
		};
		const made = built("development");
		expect(
			Object.entries(made).some(
				([file, source]) =>
					file.endsWith(".js") && source.includes("react.transitional.element"),
			),
		).toBe(true);
		expect(built("production")).toEqual(made);
		// The river's bank has its trees made by a worker, which nothing but its address in a script leads to.
		const worker = Object.keys(made).find((name) =>
			name.startsWith("tree-worker-"),
		);
		expect(worker).toBeDefined();
		expect(
			Object.values(made).filter((text) =>
				text.includes(`new URL("/assets/${worker}"`),
			),
		).toHaveLength(1);
		const styles = Object.entries(made).find(([file]) =>
			file.endsWith(".css"),
		)?.[1];
		expect(styles).toContain(".transport");
		expect(styles).toMatch(/min-height:\s*100vh/);
		expect(styles).not.toContain("@apply");
		expect(Object.values(made).join("\n")).not.toContain(
			"react.dev/link/invalid-hook-call",
		);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}, 30_000);
