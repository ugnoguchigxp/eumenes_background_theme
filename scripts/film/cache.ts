import { join } from "node:path";
import { rename, rm } from "node:fs/promises";
import type { Loaded } from "./browser";
import { reports } from "./build";

type Frame = Awaited<ReturnType<Loaded["draw"]>>;
const checksum = (bytes: Uint8Array) =>
	Buffer.from(Bun.SHA256.hash(bytes, "hex"), "hex");
/** Opt-in for deterministic, self-contained films. Cache lossless pixels and observations together.
 * A complete file is published atomically, so interrupted or concurrent runs can resume safely. */
export function cacheOf(
	work: Loaded,
	take: string,
	width: number,
	height: number,
) {
	const id = Bun.SHA256.hash(
		JSON.stringify([
			"rgba-1",
			work.hash,
			work.environment,
			take,
			width,
			height,
		]),
		"hex",
	);
	const dir = join(reports, ".cache", id);
	return {
		async read(n: number): Promise<Frame | undefined> {
			const entry = Bun.file(join(dir, String(n)));
			if (!(await entry.exists())) return;
			const data = Buffer.from(await entry.arrayBuffer());
			if (
				data.length < 36 ||
				!data.subarray(0, 32).equals(checksum(data.subarray(32)))
			)
				return;
			const end = 36 + data.readUInt32LE(32);
			return {
				...JSON.parse(data.toString("utf8", 36, end)),
				bytes: data.subarray(end),
			};
		},
		async put({ bytes, ...info }: Frame) {
			const file = join(dir, String(info.frame));
			const temp = file + "." + crypto.randomUUID();
			const json = Buffer.from(JSON.stringify(info));
			const size = Buffer.alloc(4);
			size.writeUInt32LE(json.length);
			const data = Buffer.concat([size, json, bytes]);
			try {
				await Bun.write(temp, Buffer.concat([checksum(data), data]));
				await rename(temp, file);
			} finally {
				await rm(temp, { force: true });
			}
		},
	};
}
