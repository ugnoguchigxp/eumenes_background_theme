/**
 * Before every test file (bunfig.toml): sees to it that no test run is left behind. A thread of its own looks on,
 * for a test that never gives way cannot be stopped from its own thread, not by bun's `--timeout` either.
 */
import { afterEach, beforeEach } from "bun:test";
import { Worker } from "node:worker_threads";

/** Minutes that one test may take before it counts as stuck: far more than the slowest does on a busy machine. */
const MINUTES = 10;

const looker = new Worker(new URL("./watched-thread.ts", import.meta.url), {
	workerData: {
		pid: process.pid,
		parent: process.ppid,
		seconds: Number(process.env.TEST_STUCK_SECONDS ?? MINUTES * 60),
	},
});
looker.unref();
const alive = () => looker.postMessage("alive");
beforeEach(alive);
afterEach(alive);
