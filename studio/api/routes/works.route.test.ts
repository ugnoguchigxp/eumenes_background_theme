import { Database } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, it, vi } from "bun:test";
import { hc } from "hono/client";
import { emptyWork, sample, type Edit, type Work } from "../../shared/play";
import {
	editedWork,
	openWork,
	problem,
	versionList,
	workList,
	workRevision,
} from "../../shared/schemas/works";
import type { AppType } from "../app/hono";
import { openApp, site } from "../test/app";

let app: Awaited<ReturnType<typeof openApp>>;
/** The API, called as the pages call it. */
const client = hc<AppType>(`${site}/api`, {
	fetch: (input: string | URL | Request, init?: RequestInit) => {
		const headers = new Headers(init?.headers);
		headers.set("Origin", site);
		return app.request(String(input), { ...init, headers });
	},
});

beforeAll(async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	app = await openApp();
});
afterAll(async () => {
	await app.close();
	vi.restoreAllMocks();
});

const { works } = client;
const at = (id: string) => ({ param: { id } });
const problemOf = async (response: { json(): Promise<unknown> }) =>
	problem.parse(await response.json());
async function made(work?: unknown) {
	const response = await works.$post({ json: work ? { work } : {} });
	expect(response.status).toBe(201);
	return openWork.parse(await response.json());
}
async function edit(id: string, revision: number, edits: Edit[]) {
	const response = await works[":id"].edits.$post({
		...at(id),
		json: { revision, edits },
	});
	expect(response.status).toBe(200);
	return editedWork.parse(await response.json());
}
async function go(
	id: string,
	revision: number,
	to: "before" | "after" | number,
) {
	const response = await works[":id"].head.$post({
		...at(id),
		json: { revision, to },
	});
	expect(response.status).toBe(200);
	return openWork.parse(await response.json());
}
const open = async (id: string) =>
	openWork.parse(await (await works[":id"].$get(at(id))).json());
const history = async (id: string) =>
	versionList.parse(await (await works[":id"].versions.$get(at(id))).json());
const text = (work: Work) => JSON.stringify(work);
const titled = (title: string): Edit[] => [{ op: "change", set: { title } }];

describe("works", () => {
	it("makes, changes, takes back, does again, goes to any version and removes", async () => {
		const first = await made(sample);
		expect(first).toMatchObject({ revision: 1, before: false, after: false });
		expect(text(first.work)).toBe(text(sample));

		const { id } = first;
		const second = await edit(id, 1, [
			{ op: "addEvent", to: "b7", event: { do: "wait", long: "short" } },
		]);
		expect(second.made).toEqual(["e12"]);
		expect(second).toMatchObject({ revision: 2, before: true, after: false });

		const back = await go(id, 2, "before");
		expect(back).toMatchObject({ revision: 3, version: first.version });
		expect(back).toMatchObject({ before: false, after: true });
		expect(text(back.work)).toBe(text(first.work));
		const again = await go(id, 3, "after");
		expect(text(again.work)).toBe(text(second.work));

		await go(id, 4, "before");
		const other = await edit(id, 5, titled("別の枝"));
		await go(id, 6, first.version);
		// The newest made from it, not the one that was there before.
		expect((await go(id, 7, "after")).version).toBe(other.version);
		const old = await go(id, 8, second.version);
		expect(text(old.work)).toBe(text(second.work));

		const { head, versions } = await history(id);
		expect(head).toBe(second.version);
		expect(versions.map(({ id, parent }) => [id, parent])).toEqual([
			[other.version, first.version],
			[second.version, first.version],
			[first.version, null],
		]);
		expect(versions.every(({ by }) => by === "person")).toBe(true);
		const { revision } = workRevision.parse(
			await (await works[":id"].revision.$get(at(id))).json(),
		);
		expect(revision).toBe(9);
		expect(await open(id)).toEqual(old);

		expect((await works[":id"].$delete(at(id))).status).toBe(204);
		expect((await works[":id"].$get(at(id))).status).toBe(404);
		const db = new Database(app.databaseUrl, { readonly: true });
		expect(
			db.query("SELECT id FROM versions WHERE work_id = ?").all(id),
		).toEqual([]);
		db.close();
	});

	it("records what a work is made with, and stops one that was made with something else", async () => {
		const { madeWith, ...unsaid } = sample;
		const first = await made(unsaid);
		expect(text(first.work)).toBe(text(sample));
		const older = {
			...sample,
			madeWith: { ...madeWith!, people: madeWith!.people! + 1 },
		};
		const { id, work } = await made(older);
		expect(text(work)).toBe(text(older));
		const refused = await app.request(`/api/works/${id}/page`);
		expect(refused.status).toBe(409);
		const { faults } = await problemOf(refused);
		expect(faults).toMatchObject([{ kind: "version", of: "grandmother" }]);
		// Another change leaves it so.
		const titledOnly = await edit(id, 1, titled(sample.title));
		expect(text(titledOnly.work)).toBe(text(older));
		const anew = await edit(id, 2, faults![0]!.fix!);
		expect(text(anew.work)).toBe(text(sample));
		expect(text((await go(id, 3, "before")).work)).toBe(text(older));
	});

	it("begins with an empty work, and lists the one changed last first", async () => {
		const empty = await made();
		expect(empty.work).toEqual(emptyWork());
		const faulty = await made({ ...sample, props: [] });
		await Bun.sleep(2);
		await edit(empty.id, 1, titled("あとで"));
		const response = await works.$get();
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		const list = workList.parse(await response.json()).works;
		expect(list.slice(0, 2)).toMatchObject([
			{ id: empty.id, title: "あとで", scenes: 0, faults: 0 },
			{ id: faulty.id, title: sample.title, scenes: 2 },
		]);
		expect(list[1]!.faults).toBeGreaterThan(0);
	});

	it("gives no two works one id", async () => {
		const { id } = await made();
		expect(id).toMatch(/^w[a-z2-9]{8}$/);
		const random = vi.spyOn(crypto, "getRandomValues");
		const one = Uint8Array.from([7, 7, 7, 7, 7, 7, 7, 7]);
		const other = Uint8Array.from([8, 8, 8, 8, 8, 8, 8, 8]);
		for (const drawn of [one, one, other]) random.mockReturnValueOnce(drawn);
		const ids = [(await made()).id, (await made()).id];
		random.mockRestore();
		expect(ids).toEqual(["whhhhhhhh", "wjjjjjjjj"]);
	});

	it("does not change what somebody else has changed since", async () => {
		const { id } = await made(sample);
		const send = (title: string) =>
			works[":id"].edits.$post({
				...at(id),
				json: { revision: 1, edits: titled(title), says: title },
			});
		const both = await Promise.all([send("一"), send("二")]);
		expect(both.map(({ status }) => Number(status)).sort()).toEqual([200, 409]);
		const [late] = both.filter(({ ok }) => !ok);
		const now = await open(id);
		expect(now.revision).toBe(2);
		expect((await problemOf(late!)).now).toEqual(now);
		const { versions } = await history(id);
		expect(versions).toHaveLength(2);
		expect(versions[0]!.says).toBe(now.work.title);

		const head = await works[":id"].head.$post({
			...at(id),
			json: { revision: 1, to: "before" },
		});
		expect(Number(head.status)).toBe(409);
		expect((await problemOf(head)).now).toEqual(now);
	});

	it("does once what is sent twice, whatever others did since", async () => {
		const { id } = await made(sample);
		const send = async (revision: number, key: string) => {
			const response = await works[":id"].edits.$post({
				...at(id),
				json: { revision, key, edits: [wait] },
			});
			return { status: Number(response.status), body: await response.json() };
		};
		const wait: Edit = {
			op: "addBeat",
			to: "home",
			beat: { events: [{ do: "wait", long: "short" }] },
		};
		expect((await send(1, "one")).body).toMatchObject({
			revision: 2,
			made: ["b8", "e12"],
		});
		await edit(id, 2, titled("よそで"));
		const again = await send(1, "one");
		expect(again).toMatchObject({
			status: 200,
			body: { revision: 3, made: [], work: { title: "よそで" } },
		});
		expect((await send(1, "two")).status).toBe(409);
		// (Another work knows nothing of it.)
		const other = await made(sample);
		const response = await works[":id"].edits.$post({
			...at(other.id),
			json: { revision: 1, key: "one", edits: [wait] },
		});
		expect(Number(response.status)).toBe(200);
	});

	it("takes nothing for a work that is none", async () => {
		const response = await works.$post({ json: { work: null } });
		expect(Number(response.status)).toBe(422);
	});

	it("stores what cannot be played yet, but nothing that spoils the form", async () => {
		const { id } = await made(sample);
		const send = (edits: Edit[]) =>
			works[":id"].edits.$post({ ...at(id), json: { revision: 1, edits } });
		for (const edits of [
			[...titled("半分"), { op: "remove", id: "nobody" }],
			[{ op: "change", id: "e1", set: { colour: "red" } }],
			[{ op: "paint" }],
		]) {
			const refused = await send(edits as Edit[]);
			expect(Number(refused.status)).toBe(422);
			const { message, faults } = await problemOf(refused);
			expect(message).toMatch(/。$/);
			expect(faults!.length).toBeGreaterThan(0);
		}
		expect((await open(id)).revision).toBe(1);
		expect((await history(id)).versions).toHaveLength(1);

		const broken = await edit(id, 1, [{ op: "remove", id: "b2" }]);
		expect((await open(id)).work).toEqual(broken.work);
	});

	it("changes nothing that has been watched, if it is told how far that was", async () => {
		const { id } = await made(sample);
		const played = { scene: "river", beat: "b2" };
		const without = (beat: string) =>
			works[":id"].edits.$post({
				...at(id),
				json: { revision: 1, played, edits: [{ op: "remove", id: beat }] },
			});
		const seen = await without("b1");
		expect(seen.status).toBe(422);
		expect((await problemOf(seen)).faults).toMatchObject([{ kind: "played" }]);
		expect((await open(id)).revision).toBe(1);
		expect((await without("b7")).status).toBe(200);
	});

	it("says what is wrong with a request", async () => {
		const { id, version } = await made(sample);
		const other = await made();
		for (const to of ["before", "after", other.version, 999_999] as const) {
			const nowhere = await works[":id"].head.$post({
				...at(id),
				json: { revision: 1, to },
			});
			expect(Number(nowhere.status)).toBe(422);
			expect((await problemOf(nowhere)).faults).toHaveLength(1);
		}
		expect(await open(id)).toMatchObject({ revision: 1, version });

		const formless = await works.$post({ json: { work: { format: 1 } } });
		expect(Number(formless.status)).toBe(422);
		expect((await problemOf(formless)).faults![0]!.kind).toBe("form");

		const send = (body: string) =>
			app.request("/api/works", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body,
			});
		const wrong = await send("[]");
		expect(wrong.status).toBe(422);
		expect((await problemOf(wrong)).faults![0]).toMatchObject({
			kind: "form",
			names: ["the request", expect.any(String)],
		});
		const torn = await send("{");
		expect(torn.status).toBe(400);
		expect((await problemOf(torn)).message).toContain("JSON");
		const large = await send(`{"work":"${"x".repeat(4 * 1024 * 1024)}"}`);
		expect(large.status).toBe(413);
		expect((await problemOf(large)).message).toContain("4 MB");

		const none = at("wnothere");
		for (const response of await Promise.all([
			works[":id"].$get(none),
			works[":id"].revision.$get(none),
			works[":id"].versions.$get(none),
			works[":id"].file.$get(none),
			works[":id"].$delete(none),
			works[":id"].edits.$post({
				...none,
				json: { revision: 1, edits: titled("無") },
			}),
		])) {
			expect(Number(response.status)).toBe(404);
			expect((await problemOf(response)).message).toBe(
				"この作品はありません。",
			);
		}
	});

	it("gives a file named after the work, whatever it is called", async () => {
		const file = async (title: string) => {
			const { id } = await made({ ...sample, title });
			const response = await works[":id"].file.$get(at(id));
			expect(response.status).toBe(200);
			expect(await response.json()).toEqual({ ...sample, title });
			const header = response.headers.get("Content-Disposition")!;
			expect(header).toMatch(
				/^attachment; filename="work\.json"; filename\*=UTF-8''[\w.%~!-]+$/,
			);
			return decodeURIComponent(header.split("''")[1]!);
		};
		expect(await file("桃を拾う")).toBe("桃を拾う.json");
		expect(await file("a\r\nX-Evil: 1")).toBe("a X-Evil 1.json");
		expect(await file(`../"it's" (1)*;\ud800`)).toBe("it's (1) ;.json");
		expect(await file("")).toBe("作品.json");
	});

	it("leaves alone what cannot be read, and shows the others", async () => {
		const [torn, odd] = [await made(sample), await made(sample)];
		const fine = await made(sample);
		await edit(torn.id, 1, titled("壊れる"));
		const db = new Database(app.databaseUrl);
		const spoil = db.query(
			"UPDATE versions SET work = ? WHERE id = (SELECT head FROM works WHERE id = ?)",
		);
		spoil.run("{", torn.id);
		spoil.run('{"format":1}', odd.id);
		db.close();
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		for (const { id } of [torn, odd]) {
			const response = await works[":id"].$get(at(id));
			expect(Number(response.status)).toBe(500);
			expect((await problemOf(response)).message).toContain("読めません");
		}
		log.mockRestore();
		const { works: all } = workList.parse(await (await works.$get()).json());
		const listed = (id: string) => all.find((one) => one.id === id);
		expect(listed(torn.id)).toMatchObject({
			title: "（読めない作品）",
			faults: 1,
		});
		expect(listed(fine.id)!.title).toBe(sample.title);
		// A version from before can still be read.
		expect(text((await go(torn.id, 2, "before")).work)).toBe(text(sample));
	});
});
