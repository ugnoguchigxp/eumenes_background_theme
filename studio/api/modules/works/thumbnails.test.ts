import { expect, it, vi } from "bun:test";
import { sample } from "../../../shared/play";
import { openApp } from "../../test/app";
import { createThumbnails } from "./thumbnails";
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
