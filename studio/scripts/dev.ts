import type { Subprocess } from "bun";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildApi } from "./build-api";
import { buildWeb } from "./build-web";
import { openDevControl, requestDevApply } from "./dev-control";

const root = resolve(import.meta.dir, "..");

async function stop(child: Subprocess) {
	if (child.exitCode !== null || child.signalCode !== null) return;
	child.kill("SIGTERM");
	const deadline = setTimeout(() => child.kill("SIGKILL"), 12_000);
	try {
		await child.exited;
	} finally {
		clearTimeout(deadline);
	}
}

async function develop(args: string[]) {
	const { values } = parseArgs({
		args,
		options: { host: { type: "string" }, port: { type: "string" } },
	});
	const env = {
		...process.env,
		HOST: values.host ?? process.env.HOST,
		PORT: values.port ?? process.env.PORT,
	};
	const workspace = join(root, "dist");
	await mkdir(workspace, { recursive: true });
	const directory = await mkdtemp(join(workspace, "dev-"));

	let child: Subprocess | undefined;
	let currentBuild: string | undefined;
	let applying: Promise<Response> | undefined;
	let started = false;
	const lifetime = new AbortController();
	const shutdown = Promise.withResolvers<void>();
	const cancel = () => {
		lifetime.abort();
		shutdown.resolve();
	};
	process.on("SIGINT", cancel);
	process.on("SIGTERM", cancel);

	async function startBuild(build: string) {
		lifetime.signal.throwIfAborted();
		const ready = Promise.withResolvers<void>();
		const server = Bun.spawn(
			[process.execPath, "--no-orphans", join(build, "server.js")],
			{
				cwd: root,
				env: { ...env, STUDIO_WEB_ROOT: join(build, "web") },
				stdout: "inherit",
				stderr: "inherit",
				ipc(message) {
					if (message === "server_started") ready.resolve();
				},
			},
		);
		const timer = setTimeout(
			() =>
				ready.reject(new Error("Timed out starting the development server.")),
			10_000,
		);
		try {
			await Promise.race([
				ready.promise,
				server.exited.then((code) => {
					throw new Error(`The development server exited (${code}).`);
				}),
				shutdown.promise.then(() => lifetime.signal.throwIfAborted()),
			]);
			lifetime.signal.throwIfAborted();
			return server;
		} catch (error) {
			await stop(server);
			throw error;
		} finally {
			clearTimeout(timer);
		}
	}

	async function replace() {
		const build = await mkdtemp(join(directory, "build-"));
		try {
			await buildWeb(join(build, "web"), true);
			await buildApi(build);
			lifetime.signal.throwIfAborted();
			const previousBuild = currentBuild;
			if (child) await stop(child);
			child = undefined;
			try {
				child = await startBuild(build);
			} catch (startupError) {
				if (!previousBuild || lifetime.signal.aborted) throw startupError;
				const startupMessage =
					startupError instanceof Error
						? startupError.message
						: String(startupError);
				try {
					child = await startBuild(previousBuild);
				} catch (restoreError) {
					const restoreMessage =
						restoreError instanceof Error
							? restoreError.message
							: String(restoreError);
					throw new AggregateError(
						[startupError, restoreError],
						`${startupMessage}\nCould not restore the previous build. ${restoreMessage}`,
						{ cause: restoreError },
					);
				}
				throw new Error(`${startupMessage}\nRestored the previous build.`, {
					cause: startupError,
				});
			}
			currentBuild = build;
			if (previousBuild)
				await rm(previousBuild, { recursive: true, force: true });
		} catch (error) {
			if (currentBuild !== build)
				await rm(build, { recursive: true, force: true });
			throw error;
		}
	}

	let closeControl: (() => Promise<void>) | undefined;
	try {
		closeControl = openDevControl(root, () => {
			if (!started || lifetime.signal.aborted) {
				return new Response(
					"The development launcher is starting or stopping.",
					{ status: 503 },
				);
			}
			if (applying)
				return new Response("Another apply is in progress.", { status: 409 });
			applying = replace()
				.then(
					() =>
						new Response(
							"Applied API and Web changes. Reload the browser tab.",
						),
					(error) => {
						console.error(error);
						return new Response(`Apply failed: ${error.message}`, {
							status: 500,
						});
					},
				)
				.finally(() => {
					applying = undefined;
				});
			return applying;
		});
		await replace();
		started = true;
		console.log(
			"Development server ready. Run bun run apply to load source changes.",
		);
		await shutdown.promise;
	} finally {
		cancel();
		await applying;
		try {
			if (child) await stop(child);
		} finally {
			await closeControl?.();
			await rm(directory, { recursive: true, force: true });
			process.off("SIGINT", cancel);
			process.off("SIGTERM", cancel);
		}
	}
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	try {
		if (args[0] === "apply") {
			if (args.length !== 1) throw new Error("Usage: bun run apply");
			console.log(await requestDevApply(root));
		} else {
			await develop(args);
		}
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	}
}
