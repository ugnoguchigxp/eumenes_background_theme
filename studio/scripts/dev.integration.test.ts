import { expect, it } from "bun:test";
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { repositoryRoot } from "../shared/root";

it("applies edits only on request and preserves the last working build after failures", async () => {
	const original = process.cwd();
	// A copy of the studio, with the rest of the repository beside it as it is.
	const repository = mkdtempSync(join(tmpdir(), "studio-dev-contract-"));
	const root = join(repository, "studio");
	const fixturePort = Bun.serve({
		hostname: "127.0.0.1",
		port: 0,
		fetch: () => new Response(),
	});
	const port = fixturePort.port;
	await fixturePort.stop(true);
	const url = `http://127.0.0.1:${port}`;
	let server: ReturnType<typeof Bun.spawn> | undefined;
	try {
		for (const path of [
			"api",
			"shared",
			"scripts",
			"web",
			"package.json",
			"bunfig.toml",
			"tsconfig.json",
		]) {
			cpSync(resolve(original, path), join(root, path), { recursive: true });
		}
		symlinkSync(resolve(original, "node_modules"), join(root, "node_modules"));
		for (const path of [
			"src",
			"scripts",
			"browser",
			"node_modules",
			"package.json",
		])
			symlinkSync(join(repositoryRoot(), path), join(repository, path));
		const env = {
			...process.env,
			NODE_ENV: "development",
			HOST: "127.0.0.1",
			PORT: String(port),
			DATABASE_URL: join(root, "app.sqlite"),
		};
		const apply = async () => {
			const command = Bun.spawn([process.execPath, "run", "apply"], {
				cwd: root,
				env,
				stdout: "pipe",
				stderr: "pipe",
			});
			const [code, out, err] = await Promise.all([
				command.exited,
				new Response(command.stdout).text(),
				new Response(command.stderr).text(),
			]);
			return { code, out, err };
		};

		expect((await apply()).err).toContain("No development launcher is running");
		server = Bun.spawn([process.execPath, "scripts/dev.ts"], {
			cwd: root,
			env,
			stdout: "inherit",
			stderr: "inherit",
		});
		const health = async () =>
			(
				await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1000) })
			).json();
		const initialHealth = { status: "ok", service: "theater-studio" };
		await expect
			.poll(() => health().catch(() => null), { timeout: 60_000 })
			.toEqual(initialHealth);
		const home = async () =>
			(
				await fetch(`${url}/river`, { signal: AbortSignal.timeout(1000) })
			).text();
		expect(await home()).toContain("<title>シアター</title>");

		const page = join(root, "web/index.html");
		const route = join(root, "api/routes/health.route.ts");
		const previousRoute = await Bun.file(route).text();
		await Bun.write(
			page,
			(await Bun.file(page).text()).replace(
				"<title>シアター</title>",
				"<title>Applied update</title>",
			),
		);
		await Bun.write(route, `${previousRoute}\nconst broken = ;`);
		expect(await home()).toContain("<title>シアター</title>");
		expect(await health()).toEqual(initialHealth);
		const failed = await apply();
		expect(failed.code).toBe(1);
		expect(failed.err).toContain("Apply failed");
		expect(await home()).toContain("<title>シアター</title>");
		expect(await health()).toEqual(initialHealth);

		const updatedRoute = previousRoute.replace(
			'status: "ok"',
			'status: "updated", pid: process.pid',
		);
		await Bun.write(route, updatedRoute);
		const applied = await apply();
		expect(applied.code, applied.err).toBe(0);
		expect(applied.out).toContain("Applied API and Web changes");
		expect(await home()).toContain("<title>Applied update</title>");
		const updatedHealth = { ...initialHealth, status: "updated" };
		const updatedProcess = await health();
		expect(updatedProcess).toEqual({
			...updatedHealth,
			pid: expect.any(Number),
		});

		const entrypoint = join(root, "api/app/server.ts");
		const workingEntrypoint = await Bun.file(entrypoint).text();
		await Bun.write(
			entrypoint,
			`throw new Error("Development test startup failure");\n${workingEntrypoint}`,
		);
		await Bun.write(
			page,
			(await Bun.file(page).text()).replace(
				"<title>Applied update</title>",
				"<title>Retried update</title>",
			),
		);
		await Bun.write(route, updatedRoute.replace('"updated"', '"retried"'));

		const failedStartup = await apply();
		expect(failedStartup.code).toBe(1);
		expect(failedStartup.err).toContain("The development server exited (1)");
		expect(failedStartup.err).toContain("Restored the previous build");
		expect(await home()).toContain("<title>Applied update</title>");
		const restoredProcess = await health();
		expect(restoredProcess).toEqual({
			...updatedHealth,
			pid: expect.any(Number),
		});
		expect(restoredProcess.pid).not.toBe(updatedProcess.pid);

		await Bun.write(entrypoint, workingEntrypoint);
		const retried = await apply();
		expect(retried.code, retried.err).toBe(0);
		expect(await home()).toContain("<title>Retried update</title>");
		expect(await health()).toEqual({
			...initialHealth,
			status: "retried",
			pid: expect.any(Number),
		});
	} finally {
		if (server) {
			server.kill("SIGTERM");
			await server.exited;
		}
		rmSync(repository, { recursive: true, force: true });
	}
}, 120_000);
