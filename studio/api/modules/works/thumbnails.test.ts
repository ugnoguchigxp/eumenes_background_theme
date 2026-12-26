import { expect, it, vi } from "bun:test";
import { sample } from "../../../shared/play";
import { openApp } from "../../test/app";
import { createThumbnails, takeThumbnail } from "./thumbnails";
import { createWorks } from "./works";

it("shares a capture, serves the stored image, and keeps only pictures of the current version", async () => {
	const app = await openApp();
	try {
		const works = createWorks(app.dbRuntime.client);
		const first = await works.create(sample, "person");
		const behind = Promise.withResolvers<Buffer>();
		const started = Promise.withResolvers<void>();
		const initialImage = Buffer.from("first picture");
		const currentImage = Buffer.from("current picture");
		const take = vi
			.fn()
			.mockResolvedValueOnce(initialImage)
			.mockImplementationOnce(() => {
				started.resolve();
				return behind.promise;
			})
			.mockResolvedValueOnce(currentImage);
		const thumbnail = createThumbnails(works, take);
		expect(await Promise.all([thumbnail(first), thumbnail(first)])).toEqual([
			initialImage,
			initialImage,
		]);
		expect(take).toHaveBeenCalledTimes(1);
		const address = `/api/works/${first.id}/thumbnail`;
		const served = await app.request(address);
		expect(served.status).toBe(200);
		expect(served.headers.get("content-type")).toBe("image/webp");
		expect(Buffer.from(await served.bytes())).toEqual(initialImage);

		const change = (revision: number, title: string) =>
			works.edit(first.id, revision, [{ op: "change", set: { title } }], {
				by: "person",
			});
		const next = await change(first.revision, "桃を拾う、二度目");
		const stale = thumbnail(next);
		await started.promise;
		const latest = await change(next.revision, "桃を拾う、三度目");
		behind.resolve(Buffer.from("stale picture"));
		expect(await stale).toBeUndefined();
		expect(works.thumbnail(latest.id, latest.version)).toBeUndefined();
		expect(await thumbnail(latest)).toEqual(currentImage);
		expect(works.thumbnail(latest.id, latest.version)).toEqual(currentImage);
		expect(await thumbnail(latest)).toEqual(currentImage);
		expect(take).toHaveBeenCalledTimes(3);
	} finally {
		await app.close();
	}
});

/** Stands for the program with the camera: says this, and ends so. */
const camera = (image: string, why = "", code = 0) =>
	vi.spyOn(Bun, "spawn").mockImplementation(
		() =>
			({
				stdout: new Response(image).body,
				stderr: new Response(why).body,
				exited: Promise.resolve(code),
			}) as never,
	);

it("takes only a WebP for a picture, and tells why there is none", async () => {
	const { signal } = new AbortController();
	const webp = "RIFF....WEBPVP8 ";
	const spawned = camera(webp);
	try {
		expect((await takeThumbnail(sample, signal)).toString()).toBe(webp);
		expect(spawned.mock.calls[0]![0]).toContain("--work");
		camera("");
		await expect(takeThumbnail(sample, signal)).rejects.toThrow(
			"サムネイルを撮影できませんでした。",
		);
		camera(webp, "no browser is there", 1);
		await expect(takeThumbnail(sample, signal)).rejects.toThrow(
			"no browser is there",
		);
	} finally {
		spawned.mockRestore();
	}
});

it("goes without a picture if none can be taken, and tries again when it is asked for once more", async () => {
	const app = await openApp();
	const quiet = vi.spyOn(console, "log").mockImplementation(() => {});
	const spawned = camera("", "no browser is there", 1);
	try {
		const { id } = await createWorks(app.dbRuntime.client).create(
			sample,
			"person",
		);
		const address = `/api/works/${id}/thumbnail`;
		const shown = async () =>
			Buffer.from(await (await app.request(address)).bytes()).toString(
				"latin1",
			);
		const webp = "RIFF....WEBPVP8 ";
		// (An empty stage is shown in its place.)
		expect(await shown()).not.toBe(webp);
		camera(webp);
		expect(await shown()).toBe(webp);
	} finally {
		spawned.mockRestore();
		quiet.mockRestore();
		await app.close();
	}
});
