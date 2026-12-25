import { dlopen, FFIType } from "bun:ffi";
import { createHash } from "node:crypto";
import {
	closeSync,
	constants,
	lstatSync,
	mkdirSync,
	openSync,
	realpathSync,
	unlinkSync,
} from "node:fs";
import { join } from "node:path";

const applyUrl = "http://localhost/apply";
const unavailable =
	"No development launcher is running. Start it with bun run dev.";

function controlPaths(root: string) {
	const uid = process.getuid?.();
	if (uid === undefined)
		throw new Error("Development apply requires macOS or Linux.");
	const key = createHash("sha256")
		.update(realpathSync(root))
		.digest("hex")
		.slice(0, 24);
	const directory = `/tmp/theater-studio-${uid}-${key}`;
	return { uid, directory, socket: join(directory, "apply.sock") };
}

function privateDirectory(directory: string, uid: number) {
	const entry = lstatSync(directory, { throwIfNoEntry: false });
	if (
		entry &&
		(!entry.isDirectory() || entry.uid !== uid || (entry.mode & 0o077) !== 0)
	) {
		throw new Error(
			"Development control directory must be private to its owner.",
		);
	}
	return entry;
}

function privateSocket(socket: string, uid: number) {
	const entry = lstatSync(socket, { throwIfNoEntry: false });
	if (entry && (!entry.isSocket() || entry.uid !== uid)) {
		throw new Error("Development control socket must be owned by this user.");
	}
	return entry;
}

export function openDevControl(
	root: string,
	apply: () => Promise<Response> | Response,
) {
	const { uid, directory, socket } = controlPaths(root);
	mkdirSync(directory, { mode: 0o700, recursive: true });
	privateDirectory(directory, uid);
	const systemLibrary =
		process.platform === "darwin" ? "/usr/lib/libSystem.B.dylib" : "libc.so.6";
	const library = dlopen(systemLibrary, {
		flock: { args: [FFIType.i32, FFIType.i32], returns: FFIType.i32 },
	});
	try {
		const lock = openSync(
			join(directory, "owner.lock"),
			constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW,
			0o600,
		);
		try {
			// LOCK_EX | LOCK_NB releases on process exit, even after a crash.
			if (library.symbols.flock(lock, 2 | 4) !== 0) {
				throw new Error("A development launcher already owns this checkout.");
			}
			if (privateSocket(socket, uid)) unlinkSync(socket);
			const server = Bun.serve({
				unix: socket,
				idleTimeout: 60,
				fetch(request) {
					if (
						request.method !== "POST" ||
						request.url !== applyUrl ||
						request.body
					) {
						return new Response("Unknown development operation.", {
							status: 404,
						});
					}
					return apply();
				},
			});
			return async () => {
				try {
					await server.stop(true);
				} finally {
					closeSync(lock);
				}
			};
		} catch (error) {
			closeSync(lock);
			throw error;
		}
	} finally {
		library.close();
	}
}

export async function requestDevApply(root: string) {
	const { uid, directory, socket } = controlPaths(root);
	if (!privateDirectory(directory, uid) || !privateSocket(socket, uid)) {
		throw new Error(unavailable);
	}
	const response = await fetch(applyUrl, {
		unix: socket,
		method: "POST",
		redirect: "error",
		signal: AbortSignal.timeout(60_000),
	}).catch((error) => {
		if (error.code === "ECONNREFUSED" || error.code === "ENOENT")
			throw new Error(unavailable);
		throw error;
	});
	const message = await response.text();
	if (!response.ok) throw new Error(message);
	return message;
}
