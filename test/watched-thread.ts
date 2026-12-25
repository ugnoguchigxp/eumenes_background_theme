/** The thread of ./watched.ts: ends the test run if whoever started it is gone, or if one test goes on for too long. */
import { writeSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";

const { pid, parent, seconds } = workerData as {
	pid: number;
	parent: number;
	seconds: number;
};
/** Seconds since a test last began or ended: counted, not read from the clock, so that sleep does not count. */
let quiet = 0;
parentPort?.on("message", () => {
	quiet = 0;
});
const end = (why: string) => {
	// (Written at once: nothing is left to do it a moment later.)
	writeSync(2, `test/watched.ts ended this test run: ${why}\n`);
	process.kill(pid, "SIGKILL");
};
/** With `--watch` it waits between runs for as long as it takes. (Bun does not tell its tests: their command does.) */
const waits = () =>
	Bun.spawnSync(["ps", "-o", "command=", "-p", String(pid)])
		.stdout.toString()
		.includes(" --watch");
setInterval(() => {
	if (process.ppid !== parent) end("whoever started it is gone");
	else if (++quiet > seconds) {
		if (waits()) quiet = 0;
		else end(`one test took more than ${seconds} s`);
	}
}, 1000);
