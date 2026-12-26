import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { emptyWork, sample } from "../../shared/play";
import { repositoryRoot } from "../../shared/root";
import { episodeList } from "../../shared/schemas/episodes";
import {
	openWork,
	pageSize,
	problem,
	versionList,
	workList,
} from "../../shared/schemas/works";
import { versions, works } from "../db/schema";
import { preparedAudio } from "../modules/works/episodes";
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
		expect(page).toContain('<a href="/">メニューに戻る</a>');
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
		const page = await response.text();
		expect(page).not.toContain("メニューに戻る");
		const bytes = Buffer.byteLength(page);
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
		const page = await watched.text();
		expect(page).toContain(`<a href="/works/${id}">編集画面に戻る</a>`);
		expect(page).toContain('<a href="/">メニューに戻る</a>');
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

it("lists the repository's episodes and opens one by its own address", async () => {
	const list = await app.request("/api/episodes");
	expect(list.status).toBe(200);
	const { episodes } = episodeList.parse(await list.json());
	const folder = join(repositoryRoot(), "scripts/play/tales");
	expect(episodes.map(({ id }) => `${id}.json`).sort()).toEqual(
		[...new Bun.Glob("*.json").scanSync(folder)].sort(),
	);
	const id = "only-the-name";
	const title = "五日間の恋（ロミオとジュリエット）";
	expect(episodes).toContainEqual({ id, title, thumbnail: true });
	const image = await app.request(`/api/episodes/${id}/thumbnail`);
	expect(image.status).toBe(200);
	expect(image.headers.get("content-type")).toBe("image/webp");
	const bytes = Buffer.from(await image.arrayBuffer());
	expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
	for (const missing of ["no-such-episode", "only-the-name.json", "momotaro"])
		expect(
			(await app.request(`/api/episodes/${missing}/thumbnail`)).status,
		).toBe(404);
	const watched = await app.request(`/episodes/${id}`);
	expect(watched.status).toBe(200);
	expect(watched.headers.get("content-security-policy")).toContain(
		"default-src 'none'",
	);
	const page = await watched.text();
	expect(page).toContain(`<h1>${title}</h1>`);
	expect(page).toContain(
		'<a href="/episodes/only-the-name/edit">編集画面に戻る</a>',
	);
	expect(page).toContain('<a href="/">メニューに戻る</a>');
	expect(
		app.dbRuntime.client.read
			.select({ id: works.id })
			.from(works)
			.where(eq(works.episode, id))
			.get(),
	).toBeUndefined();
	for (const missing of ["no-such-episode", "only-the-name.json", "momotaro"])
		expect((await app.request(`/episodes/${missing}`)).status).toBe(404);
}, 20_000);

it("opens a single episode draft and lists it only after it is saved", async () => {
	const open = (id = "only-the-name") =>
		app.request(`/api/episodes/${id}/work`, { method: "POST" });
	const [a, b] = await Promise.all([open(), open()]);
	expect([a.status, b.status]).toEqual([200, 200]);
	const draft = openWork.parse(await a.json());
	expect(openWork.parse(await b.json()).id).toBe(draft.id);
	expect(draft).toMatchObject({
		episode: "only-the-name",
		draft: true,
		work: { title: "五日間の恋（ロミオとジュリエット）" },
	});
	const listed = async () =>
		workList
			.parse(await (await app.request("/api/works")).json())
			.works.filter(({ id }) => id === draft.id);
	expect(await listed()).toHaveLength(0);
	// (Whether its sounds have been made here is another matter.)
	const audio = await app.request(`/api/works/${draft.id}/audio`);
	const prepared = (await preparedAudio("only-the-name")) ?? null;
	expect(await audio.json()).toEqual(JSON.parse(JSON.stringify(prepared)));
	const change = await app.request(`/api/works/${draft.id}/edits`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			revision: draft.revision,
			edits: [{ op: "change", set: { title: "ロミオとジュリエットの下書き" } }],
		}),
	});
	expect(change.status).toBe(200);
	const edited = openWork.parse(await (await open()).json());
	expect(edited).toMatchObject({
		id: draft.id,
		draft: true,
		work: { title: "ロミオとジュリエットの下書き" },
	});
	expect(await listed()).toHaveLength(0);
	const response = await app.request("/episodes/only-the-name");
	expect(response.status).toBe(200);
	const page = await response.text();
	expect(page).toContain("<h1>ロミオとジュリエットの下書き</h1>");
	expect(page).toContain(`<a href="/works/${draft.id}">編集画面に戻る</a>`);

	const save = () =>
		app.request(`/api/works/${draft.id}/save`, { method: "POST" });
	const saved = openWork.parse(await (await save()).json());
	expect(saved).toMatchObject({
		id: draft.id,
		draft: false,
		version: edited.version,
	});
	expect(openWork.parse(await (await save()).json())).toEqual(saved);
	expect(await listed()).toHaveLength(1);
	for (const id of ["no-such-episode", "momotaro"])
		expect((await open(id)).status).toBe(404);
}, 20_000);

it("follows an episode that has changed since, until somebody changes the draft", async () => {
	const id = "three-caskets";
	const open = async () =>
		openWork.parse(
			await (
				await app.request(`/api/episodes/${id}/work`, { method: "POST" })
			).json(),
		);
	const watched = async () => {
		const response = await app.request(`/episodes/${id}`);
		const page = await response.text();
		return [response.status, /<h1>(.*?)<\/h1>/.exec(page)![1]];
	};
	const first = await open();
	// As it was when it was opened: of another title, and of people that are drawn otherwise by now.
	const old = structuredClone(first.work);
	old.title = "前の台本";
	old.madeWith!.people = 1;
	await app.dbRuntime.client.write.execute((db) =>
		db
			.update(versions)
			.set({ work: JSON.stringify(old) })
			.where(eq(versions.id, first.version))
			.run(),
	);
	expect((await app.request(`/works/${first.id}/play`)).status).toBe(409);
	expect(await watched()).toEqual([200, first.work.title]);

	const now = await open();
	expect(now).toMatchObject({
		id: first.id,
		draft: true,
		work: first.work,
		revision: first.revision + 1,
		before: false,
	});
	// (Nothing is lost by it, and it is done once.)
	const { versions: all } = versionList.parse(
		await (await app.request(`/api/works/${first.id}/versions`)).json(),
	);
	expect(all.map((it) => it.id)).toEqual([now.version, first.version]);
	expect(await open()).toEqual(now);

	const title = "三つの箱の下書き";
	const change = await app.request(`/api/works/${first.id}/edits`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			revision: now.revision,
			edits: [{ op: "change", set: { title } }],
		}),
	});
	expect(change.status).toBe(200);
	expect((await open()).work.title).toBe(title);
	expect(await watched()).toEqual([200, title]);
}, 20_000);
