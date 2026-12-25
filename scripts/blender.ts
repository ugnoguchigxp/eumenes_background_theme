/**
 * Blender, for the build scripts beside this, with Blender's own arguments:
 *   bun scripts/blender.ts --factory-startup --python …
 *
 * It never opens a window, whether that is asked for or not: a rule of the owner's.
 * Never three at a time on this machine, whoever started the others, and never one that grows without
 * end: both are rules of the owner's. Do not raise the limits to let a script through.
 */
import { blenderTurn } from "./workshop";

const most = { gigabytes: 12, minutes: 20 };
const text = (command: string[]) =>
	new TextDecoder().decode(Bun.spawnSync(command).stdout).trim();
await blenderTurn();
const run = Bun.spawn(
	[process.env.BLENDER ?? "blender", "--background", ...process.argv.slice(2)],
	{ stdout: "inherit", stderr: "inherit" },
);
for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const)
	process.on(signal, () => {
		run.kill(9);
		process.exit(143);
	});
const from = Date.now();
let used = 0;
let why = "";
const watch = setInterval(() => {
	const now = Number(text(["ps", "-o", "rss=", "-p", String(run.pid)])) / 1e6;
	used = Math.max(used, now || 0);
	if (now > most.gigabytes) why = `over ${most.gigabytes} GB`;
	else if (Date.now() - from > most.minutes * 60_000)
		why = `over ${most.minutes} minutes`;
	if (why) run.kill(9);
}, 250);
const code = await run.exited;
clearInterval(watch);
console.error(
	`[blender] ${((Date.now() - from) / 1000).toFixed(0)} s, at most ${used.toFixed(1)} GB${why && `, stopped: ${why}`}`,
);
process.exit(why ? 1 : code);
