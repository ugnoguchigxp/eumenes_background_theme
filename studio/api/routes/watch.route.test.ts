import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { createHash } from "node:crypto";
import { emptyWork, sample } from "../../shared/play";
import { openWork, pageSize, problem } from "../../shared/schemas/works";
import { openApp, site } from "../test/app";

let app: Awaited<ReturnType<typeof openApp>>;
beforeAll(async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	app = await openApp();
});
afterAll(async () => {
	await app.close();
	vi.restoreAllMocks();
});
async function made(work: unknown) {
	const response = await app.request("/api/works", {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: site },
		body: JSON.stringify({ work }),
	});
	return openWork.parse(await response.json()).id;
}
const broken = () => {
	const work = structuredClone(sample);
	work.scenes[0]!.beats.splice(1, 1);
	return work;
};

describe("the page of a work", () => {
	it("is watched under rules of its own, which let nothing run but what is in it", async () => {
		const id = await made({ ...sample, title: "</script><script>alert(1)" });
		const response = await app.request(`/works/${id}/play`);
		expect(response.status).toBe(200);
		const page = await response.text();
		expect(page).not.toContain("<script>alert");
		const policy = response.headers.get("content-security-policy")!;
		const allowed = /script-src ([^;]+)/.exec(policy)![1]!.split(" ");
		const code = [
			...page.matchAll(/<script(?: type="module")?>([^]*?)<\/script>/g),
		];
		expect(code).toHaveLength(2);
		expect(allowed).toEqual([
			...code.map(
				([, text]) =>
					`'sha256-${createHash("sha256").update(text!).digest("base64")}'`,
			),
			// (What unpacks the models. No text is run as a script for it.)
			"'wasm-unsafe-eval'",
		]);
		expect(policy).toContain("default-src 'none'");
		expect(response.headers.get("x-content-type-options")).toBe("nosniff");
		// All other pages keep the rules of the studio.
		const other = await app.request(`/works/${id}`);
		expect(other.headers.get("content-security-policy")).toContain(
			"script-src 'self'",
		);
	}, 20_000);

	it("is given as a file named after the work, with its size told before", async () => {
		const id = await made(sample);
		const response = await app.request(`/api/works/${id}/page`);
		expect(response.headers.get("content-disposition")).toContain(
			`filename*=UTF-8''${encodeURIComponent("桃を拾う.html")}`,
		);
		const bytes = (await response.arrayBuffer()).byteLength;
		const size = pageSize.parse(
			await (await app.request(`/api/works/${id}/page/size`)).json(),
		);
		expect(size.work + size.rest).toBe(bytes);
		expect(size.work).toBeLessThan(5_000);
		expect(size.rest).toBeGreaterThan(1_000_000);
	}, 20_000);

	it("is not made of what cannot be played; to be watched, it says why", async () => {
		const id = await made(broken());
		for (const path of ["page", "page/size"]) {
			const response = await app.request(`/api/works/${id}/${path}`);
			expect(response.status).toBe(409);
			const { faults } = problem.parse(await response.json());
			expect(faults).toEqual([expect.objectContaining({ of: "e5" })]);
		}
		const watched = await app.request(`/works/${id}/play`);
		expect(watched.status).toBe(409);
		expect(watched.headers.get("content-type")).toContain("text/html");
		const empty = await made(emptyWork());
		expect((await app.request(`/api/works/${empty}/page`)).status).toBe(409);
		expect((await app.request("/works/none/play")).status).toBe(404);
	}, 20_000);

	it("is waited for by the server for as long as it takes", async () => {
		const { patient } = await import("../middleware/patient");
		const { Hono } = await import("hono");
		const timeout = vi.fn();
		const one = new Hono().get("/", patient, (c) => c.text("done"));
		await one.request("/", {}, { timeout });
		expect(timeout).toHaveBeenCalledWith(expect.any(Request), 0);
	});
});
