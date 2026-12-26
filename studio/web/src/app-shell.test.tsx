/** @jest-environment jsdom */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { sample } from "@shared/play";
import type { OpenWork } from "@shared/schemas/works";
import { fakeHost } from "../test/host";
import { fakeServer } from "../test/server";
import { ApiStatusError } from "./api";
import { App } from "./App";
import { router } from "./router";

const stages: ReturnType<typeof fakeHost>[] = [];
vi.mock("./domains/stage/drawn/host", () => ({
	openHost() {
		const stage = fakeHost();
		stages.push(stage);
		return stage.host;
	},
}));

type Asked = { method: string; path: string; body: unknown };
/** Answers the page as the API would, with one work in it. */
function api(works: { title: string; faults: number }[] = []) {
	const { server, opened } = fakeServer();
	const asked: Asked[] = [];
	const gone = new Set<string>();
	const other: { answer?: Response } = {};
	const answerTo = async ({ method, path, body }: Asked) => {
		const [, id, way] = /^\/api\/works(?:\/(\w+))?(?:\/(\w+))?$/.exec(path)!;
		const list = works
			.map((it, i) => ({
				...it,
				id: `w${i + 1}`,
				scenes: 2,
				updatedAt: opened().updatedAt,
			}))
			.filter((it) => !gone.has(it.id));
		if (!id) return method === "GET" ? { works: list } : opened();
		if (method === "DELETE") return void gone.add(id);
		const json = body as never;
		if (way === "revision") return { revision: await server.revision() };
		if (way === "edits") return server.edit(json);
		if (way === "head") return server.goTo(json);
		if (way === "ask") return server.ask(json, new AbortController().signal);
		return opened();
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: string | URL, init?: RequestInit) => {
			const one: Asked = {
				method: init?.method ?? "GET",
				path: String(url),
				body: init?.body ? JSON.parse(String(init.body)) : undefined,
			};
			if (one.path === "/api/episodes")
				return Response.json({
					episodes: [
						{ id: "eight-barrels", title: "八つの酒樽", thumbnail: true },
					],
				});
			asked.push(one);
			if (other.answer) return other.answer.clone();
			try {
				const answer = await answerTo(one);
				return answer
					? Response.json(answer)
					: new Response(null, { status: 204 });
			} catch (error) {
				if (!(error instanceof ApiStatusError)) throw error;
				return Response.json(error.problem, { status: error.status });
			}
		}),
	);
	return { asked, other, opened: (): OpenWork => opened() };
}

beforeEach(() => {
	api();
	// (It is over only when a page is there again to go to it.)
	void router.navigate({ to: "/" });
});
afterEach(() => vi.unstubAllGlobals());

describe("the list of works", () => {
	it("links to the players, and takes a work away when that is meant", async () => {
		const { asked } = api([
			{ title: "桃を拾う", faults: 0 },
			{ title: "", faults: 2 },
		]);
		const user = userEvent.setup();
		render(<App />);
		const link = await screen.findByRole("link", { name: /桃を拾う/ });
		expect(link).toHaveAttribute("href", "/works/w1/play");
		expect(link.querySelector("img")?.getAttribute("src")).toMatch(
			/^\/api\/works\/w1\/thumbnail\?/,
		);
		const episode = await screen.findByRole("link", { name: "八つの酒樽" });
		expect(episode).toHaveAttribute("href", "/episodes/eight-barrels");
		expect(episode.querySelector("img")).toHaveAttribute(
			"src",
			"/api/episodes/eight-barrels/thumbnail",
		);
		expect(screen.getByText("間違い 2")).toBeVisible();
		await user.click(
			screen.getByRole("button", { name: "「桃を拾う」を消す" }),
		);
		const dialog = screen.getByRole("dialog");
		await user.click(within(dialog).getByRole("button", { name: "やめる" }));
		expect(asked.some(({ method }) => method === "DELETE")).toBe(false);
		await user.click(
			screen.getByRole("button", { name: "「桃を拾う」を消す" }),
		);
		await user.click(within(dialog).getByRole("button", { name: "消す" }));
		await waitFor(() =>
			expect(screen.queryByRole("link", { name: /桃を拾う/ })).toBeNull(),
		);
	});

	it("tells that a work could not be taken away", async () => {
		const { other } = api([{ title: "桃を拾う", faults: 0 }]);
		const user = userEvent.setup();
		render(<App />);
		await user.click(
			await screen.findByRole("button", { name: "「桃を拾う」を消す" }),
		);
		other.answer = Response.json(
			{ message: "この作品はありません。" },
			{ status: 404 },
		);
		const dialog = screen.getByRole("dialog");
		await user.click(within(dialog).getByRole("button", { name: "消す" }));
		expect(await screen.findByText("この作品はありません。")).toBeVisible();
	});

	it("tells what was wrong with a file, or that nobody answers", async () => {
		const { asked, other } = api();
		const user = userEvent.setup();
		render(<App />);
		expect(await screen.findByText("作品はまだありません。")).toBeVisible();
		other.answer = Response.json(
			{
				message: "作品の形が合いません。",
				faults: [{ step: 1, kind: "form", names: ["a", "b"], why: "a: b" }],
			},
			{ status: 422 },
		);
		const file = screen.getByLabelText("作品の JSON");
		const picked = vi.fn((event: Event) => event.preventDefault());
		file.addEventListener("click", picked, { once: true });
		await user.click(screen.getByRole("button", { name: "JSON から" }));
		expect(picked).toHaveBeenCalled();
		await user.upload(file, new File(["no"], "a.json"));
		expect(await screen.findByText("作品の形が合いません。")).toBeVisible();
		expect(screen.getByText("a: b")).toBeVisible();
		await user.upload(file, new File(['{"format":2}'], "a.json"));
		await waitFor(() =>
			expect(asked.map(({ body }) => body)).toEqual([
				undefined,
				{ work: "no" },
				{ work: { format: 2 } },
			]),
		);
		other.answer = undefined;
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("no connection");
			}),
		);
		await user.click(screen.getByRole("button", { name: "空の作品" }));
		expect(await screen.findByText("サーバーにつながりません。")).toBeVisible();
	});
});

describe("the page of one work", () => {
	it("opens an episode draft in the editor and places it in works on explicit save", async () => {
		const { opened } = api();
		let saved: OpenWork = {
			...opened(),
			episode: "eight-barrels",
			draft: true,
		};
		const otherwise = fetch;
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string | URL, init?: RequestInit) => {
				const path = String(url);
				if (
					path === "/api/episodes/eight-barrels/work" ||
					path === `/api/works/${saved.id}`
				)
					return Response.json(saved);
				// (It is opened without the mix too.)
				if (path === `/api/works/${saved.id}/audio`)
					return Response.json({ message: "読めません。" }, { status: 500 });
				if (path === `/api/works/${saved.id}/save`) {
					saved = { ...saved, draft: false, revision: saved.revision + 1 };
					return Response.json(saved);
				}
				return otherwise(url, init);
			}),
		);
		const user = userEvent.setup();
		render(<App />);
		await act(() =>
			router.navigate({
				to: "/episodes/$id/edit",
				params: { id: "eight-barrels" },
			}),
		);
		expect(await screen.findByText("下書きを保存しました")).toBeVisible();
		const publish = screen.getByRole("button", { name: "作品一覧に保存" });
		await user.click(publish);
		await waitFor(() => expect(publish).not.toBeInTheDocument());
		expect(screen.getByText("作品一覧に保存しました。")).toBeVisible();
	});

	it("opens a new one, saves what is done, and closes the stage as it is left", async () => {
		const { asked, opened } = api();
		const user = userEvent.setup();
		render(<App />);
		await user.click(
			await screen.findByRole("button", { name: /見本「桃を拾う」/ }),
		);
		const title = await screen.findByLabelText("作品の題");
		expect(asked.find(({ method }) => method === "POST")).toMatchObject({
			path: "/api/works",
			body: { work: sample },
		});
		await user.type(title, "。");
		await user.tab();
		await waitFor(() => expect(opened().work.title).toBe("桃を拾う。"));
		// As soon as somebody comes back to the page it is asked whether others have changed the work.
		document.dispatchEvent(new Event("visibilitychange"));
		await waitFor(() =>
			expect(asked.at(-1)!.path).toBe("/api/works/w1/revision"),
		);
		await user.click(screen.getByRole("button", { name: "取り消す" }));
		await waitFor(() => expect(title).toHaveValue("桃を拾う"));
		await user.click(screen.getByRole("tab", { name: /AI に頼む/ }));
		await user.type(screen.getByLabelText("どう直しますか"), "驚かせて");
		await user.click(screen.getByRole("button", { name: "頼む" }));
		expect(await screen.findByText(/驚きを強めました/)).toBeVisible();
		await user.click(screen.getByRole("link", { name: "作品一覧" }));
		expect(await screen.findByRole("heading", { name: "作品" })).toBeVisible();
		expect(stages.at(-1)!.closed()).toBe(true);
	});

	it("closes the stage of one work when it goes straight to another", async () => {
		const { opened } = api();
		render(<App />);
		await screen.findByText("作品はまだありません。");
		const before = stages.length;
		for (const id of ["w1", "w2"]) {
			vi.stubGlobal(
				"fetch",
				vi.fn(async () => Response.json({ ...opened(), id })),
			);
			await router.navigate({ to: "/works/$id", params: { id } });
			expect(await screen.findByLabelText("作品の題")).toBeVisible();
		}
		const [first, second] = stages.slice(before);
		expect([first!.closed(), second!.closed()]).toEqual([true, false]);
		await router.navigate({ to: "/" });
		await waitFor(() => expect(second!.closed()).toBe(true));
	});

	it("tells that it is being opened, when that takes a while", async () => {
		const { opened } = api();
		const gate = Promise.withResolvers<Response>();
		render(<App />);
		await screen.findByText("作品はまだありません。");
		vi.stubGlobal(
			"fetch",
			vi.fn(() => gate.promise),
		);
		void router.navigate({ to: "/works/$id", params: { id: "slow" } });
		expect(
			await screen.findByText("作品を開いています…", {}, { timeout: 3000 }),
		).toBeVisible();
		gate.resolve(Response.json(opened()));
		expect(await screen.findByLabelText("作品の題")).toBeVisible();
	});

	it("opens another version of a work that cannot be read", async () => {
		const { opened } = api();
		const user = userEvent.setup();
		render(<App />);
		await screen.findByText("作品はまだありません。");
		const { updatedAt: madeAt } = opened();
		const torn = "保存された中身の形が合わないため、読めません。";
		let head = 3;
		const asked: unknown[] = [];
		vi.stubGlobal(
			"fetch",
			vi.fn(async (url: string | URL, init?: RequestInit) => {
				const path = String(url);
				if (path.endsWith("/versions"))
					return Response.json({
						head,
						versions: [3, 2, 1].map((id) => ({
							id,
							parent: id - 1 || null,
							by: "person",
							says: `${id}番目`,
							madeAt,
						})),
					});
				if (path.endsWith("/revision")) return Response.json({ revision: 7 });
				if (path.endsWith("/head")) {
					const { to } = JSON.parse(String(init!.body));
					asked.push(JSON.parse(String(init!.body)));
					if (to !== 2) head = to;
				}
				return head === 1
					? Response.json(opened())
					: Response.json({ message: torn }, { status: 500 });
			}),
		);
		const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
		await router.navigate({ to: "/works/$id", params: { id: "torn" } });
		expect(await screen.findByText(torn)).toBeVisible();
		const versions = await screen.findAllByRole("button", {
			name: "この版にする",
		});
		// The one before cannot be read either, the first can.
		await user.click(versions[0]!);
		await waitFor(() => expect(versions[0]!).toBeEnabled());
		expect(screen.getByRole("alert")).toHaveTextContent(torn);
		await user.click(versions[1]!);
		expect(await screen.findByLabelText("作品の題")).toBeVisible();
		expect(asked).toEqual([
			{ revision: 7, to: 2 },
			{ revision: 7, to: 1 },
		]);
		quiet.mockRestore();
	});

	it("tells when there is no such work, or no such page", async () => {
		const { other } = api();
		render(<App />);
		other.answer = Response.json(
			{ message: "作品がありません。" },
			{ status: 404 },
		);
		const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
		await router.navigate({ to: "/works/$id", params: { id: "none" } });
		expect(await screen.findByText("作品がありません。")).toBeVisible();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("no connection");
			}),
		);
		await router.navigate({ to: "/works/$id", params: { id: "other" } });
		expect(await screen.findByText("サーバーにつながりません。")).toBeVisible();
		await router.navigate({ to: "/nowhere" as "/" });
		expect(await screen.findByText("ページがありません")).toBeVisible();
		quiet.mockRestore();
	});
});

describe("an episode that is to be edited", () => {
	it("tells that it is being opened, and why it could not be", async () => {
		api();
		render(<App />);
		await screen.findByText("作品はまだありません。");
		const gate = Promise.withResolvers<Response>();
		vi.stubGlobal(
			"fetch",
			vi.fn(() => gate.promise),
		);
		const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
		const to = "/episodes/$id/edit";
		void router.navigate({ to, params: { id: "slow" } });
		expect(
			await screen.findByText(
				"エピソードを開いています…",
				{},
				{ timeout: 3000 },
			),
		).toBeVisible();
		gate.resolve(
			Response.json(
				{ message: "このエピソードはありません。" },
				{ status: 404 },
			),
		);
		expect(
			await screen.findByText("このエピソードはありません。"),
		).toBeVisible();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("no connection");
			}),
		);
		await router.navigate({ to, params: { id: "away" } });
		expect(await screen.findByText("サーバーにつながりません。")).toBeVisible();
		quiet.mockRestore();
	});
});
