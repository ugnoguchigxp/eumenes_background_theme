import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "bun:test";

const tempRoots: string[] = [];

afterEach(() => {
	for (const tempRoot of tempRoots.splice(0)) {
		fs.rmSync(tempRoot, { recursive: true, force: true });
	}
});

describe("CLI contract", () => {
	it("runs all migrations once", () => {
		const tempRoot = fs.mkdtempSync(
			path.join(os.tmpdir(), "theater-studio-cli-"),
		);
		tempRoots.push(tempRoot);
		const databaseUrl = path.join(tempRoot, "data", "sqlite.db");
		const migrate = () => {
			const result = spawnSync("bun", ["api/cli/migrate.ts"], {
				cwd: process.cwd(),
				encoding: "utf8",
				env: { ...process.env, DATABASE_URL: databaseUrl },
			});
			expect(result.status, result.stderr).toBe(0);
			return JSON.parse(result.stdout.slice(result.stdout.lastIndexOf("{")));
		};
		const total = fs
			.readdirSync("drizzle")
			.filter((name) => name.endsWith(".sql")).length;
		expect(migrate()).toMatchObject({ total, applied: total, skipped: 0 });
		expect(migrate()).toMatchObject({ total, applied: 0, skipped: total });
	});
});
