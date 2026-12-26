/** @jest-environment jsdom */
import {
	act,
	createEvent,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "bun:test";
import { emptyWork, sample, samples } from "@shared/play";
import { opened } from "../../test/editor";
import { useEditor } from "../domains/editor/context";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const card = (id: string) => document.getElementById(`card-${id}`)!;
const field = (name: string) => screen.getByLabelText(name);

describe("making a work with the page alone", () => {
	it("goes from nothing to two scenes that can be played", async () => {
		const { user, now, saved, opened: kept } = await opened(emptyWork());
		expect(screen.getByText(/まだ見せられる場面がありません/)).toBeVisible();
		expect(screen.getByText("まだ何も起きない作品です。")).toBeVisible();
		await user.type(field("作品の題"), "桃の話");
		await user.click(button("人を足す"));
		await user.clear(field("名前"));
		await user.type(field("名前"), "おばあさん");
		await user.selectOptions(field("性別"), "女性");
		await user.click(button("大きな桃を足す"));
		await user.click(button("場面を足す"));
		await user.selectOptions(field("おばあさん"), "洗い場");
		await user.selectOptions(field("大きな桃"), "川上");
		await user.selectOptions(field("時刻"), "夕方");
		await user.click(button("流れる"));
		await user.click(button("語り"));
		await user.type(field("文"), "桃が流れてきました。");
		await user.click(field("選んだカードと同時に始める"));
		await user.click(button("見る"));
		await user.click(field("選んだカードと同時に始める"));
		await user.click(button("歩く"));
		await user.selectOptions(field("どこへ"), "浅瀬");
		await user.selectOptions(field("速さ"), "ゆっくり");
		await user.click(button("拾う"));
		await user.click(button("場面を足す"));
		await user.click(button("せりふ"));
		await user.type(field("文"), "重いねえ。");
		await user.click(button("間"));
		await user.click(button("見る場所"));
		await saved();

		const { work, faults } = now();
		expect(faults).toEqual([]);
		expect(kept().work).toEqual(work);
		expect(work).toMatchObject({
			title: "桃の話",
			cast: [{ name: "おばあさん", person: { seed: 1, sex: -1 } }],
			props: [{ prop: "giant-peach" }],
			scenes: [
				{
					time: "evening",
					begins: { at: { p1: "washing-place", t1: "upstream" } },
				},
				{ begins: "as-left", time: "evening" },
			],
		});
		const did = work.scenes.map(({ beats }) =>
			beats.map(({ events }) => events.map((it) => it.do).join("+")),
		);
		expect(did).toEqual([
			["drift", "narrate+look", "walk", "pickUp"],
			["say", "wait", "shot"],
		]);
		expect(screen.getByRole("link", { name: "見る" })).toHaveAttribute(
			"href",
			"/works/w1/play",
		);
	});

	it("puts in nothing that somebody is lacking for", async () => {
		const { user } = await opened(emptyWork());
		await user.click(button("場面を足す"));
		for (const name of ["せりふ", "歩く", "見る", "拾う", "置く", "流れる"])
			expect(button(name)).toBeDisabled();
		for (const name of ["語り", "見る場所", "間"])
			expect(button(name)).toBeEnabled();
		expect(screen.getByText(/人と小道具を足すと/)).toBeVisible();
	});
});

describe("the cards", () => {
	it("change nothing but the words that are written", async () => {
		const { user, now, saved, asked, stage } = await opened();
		await user.click(card("e6"));
		await user.clear(field("文"));
		await user.type(field("文"), "おや。");
		await user.tab();
		await saved();
		const should = JSON.stringify(sample).replace(
			"まあ、大きな桃だこと。",
			"おや。",
		);
		expect(JSON.stringify(now().work)).toBe(should);
		expect(asked).toEqual(["せりふを直した"]);
		// The stage has shown every letter of it.
		expect(stage.shown.length).toBeGreaterThan(3);
		expect(stage.shown.at(-1)).toBe(now());
	});

	it("can be put in, changed, moved and taken out with the keyboard alone", async () => {
		const { user, beats, now } = await opened();
		const press = async (id: string) => {
			document.getElementById(id)!.focus();
			await user.keyboard("{Enter}");
		};
		await press("card-e4");
		expect(card("e4")).toHaveAttribute("aria-expanded", "true");
		await press("add-wait");
		expect(card("e12")).toHaveFocus();
		expect(beats()).toEqual(["e1 e2 e3", "e4", "e12", "e5", "e6 e7"]);
		await press("up-e12");
		expect(document.getElementById("up-e12")).toHaveFocus();
		await user.keyboard("{Enter}");
		expect(beats()[0]).toBe("e12");
		await press("down-e12");
		expect(document.getElementById("down-e12")).toHaveFocus();
		expect(beats()[1]).toBe("e12");
		await press("with-e12");
		expect(card("e12")).toHaveFocus();
		expect(beats()[0]).toBe("e1 e2 e3 e12");
		await press("apart-e12");
		expect(beats().slice(0, 2)).toEqual(["e1 e2 e3", "e12"]);
		await press("remove-e12");
		expect(card("e4")).toHaveFocus();
		expect(beats()).toEqual(["e1 e2 e3", "e4", "e5", "e6 e7"]);
		await press("card-e7");
		await press("remove-e7");
		expect(card("e6")).toHaveFocus();
		expect(now().faults).toEqual([]);
	});

	it("are put in once more, after all that begins with them", async () => {
		const { user, beats, now, saved, asked } = await opened();
		await user.click(card("e2"));
		await user.click(button("複製"));
		expect(beats()).toEqual(["e1 e2 e3", "e12", "e4", "e5", "e6 e7"]);
		expect(card("e12")).toHaveFocus();
		expect(card("e12")).toHaveAttribute("aria-expanded", "true");
		const [one, other] = now().work.scenes[0]!.beats;
		expect(other!.events).toEqual([{ ...one!.events[1]!, id: "e12" }]);
		await saved();
		expect(asked).toEqual(["流れるを足した"]);
	});

	it("are dragged to another place", async () => {
		const { beats } = await opened();
		const grips = screen.getAllByTitle("つまんで並べ替える");
		const items = grips.map((grip) => grip.closest("li")!);
		for (const [i, item] of items.entries())
			vi.spyOn(item, "getBoundingClientRect").mockReturnValue(
				new DOMRect(0, i * 100, 300, 100),
			);
		const dataTransfer = { setData() {} };
		// (jsdom knows of no place where something is dragged.)
		const over = (item: Element, clientY: number) => {
			const event = createEvent.dragOver(item);
			Object.defineProperty(event, "clientY", { value: clientY });
			fireEvent(item, event);
		};
		// Nothing is being dragged yet.
		over(items[1]!, 110);
		fireEvent.dragStart(grips[3]!, { dataTransfer });
		over(items[1]!, 110);
		expect(items[1]).toHaveAttribute("data-over", "before");
		fireEvent.drop(items[1]!);
		expect(beats()).toEqual(["e1 e2 e3", "e6 e7", "e4", "e5"]);
		fireEvent.dragStart(grips[0]!, { dataTransfer });
		over(items[0]!, 90);
		fireEvent.drop(items[0]!);
		fireEvent.dragStart(grips[0]!, { dataTransfer });
		fireEvent.dragEnd(grips[0]!);
		expect(beats()[0]).toBe("e1 e2 e3");
	});

	it("show a name that is not to be had as what it is", async () => {
		const work = structuredClone(sample);
		Object.assign(work.scenes[0]!.beats[1]!.events[0]!, { to: "castle" });
		const { user, now } = await opened(work);
		await user.click(card("e4"));
		expect(field("どこへ")).toHaveDisplayValue("castle（ここには無い）");
		await user.selectOptions(field("どこへ"), "浅瀬");
		expect(now().work).toEqual(sample);
	});

	it("say what is wrong with them, and how it is put right", async () => {
		const { user, now, beats } = await opened();
		await user.click(card("e4"));
		await user.click(button("消す"));
		const wrong = screen.getByText(/おばあさんは洗い場に、桃は浅瀬にあります/);
		expect(wrong.closest(".card")).toContainElement(card("e5"));
		expect(screen.getByText("間違い 1")).toBeVisible();
		expect(screen.getByText(/間違いが1つあります/)).toBeVisible();
		expect(screen.queryByRole("link", { name: "見る" })).toBeNull();
		await user.click(button("「歩く」を足して直す"));
		expect(now().faults).toEqual([]);
		expect(beats()).toHaveLength(4);
	});

	it("are found from the list of all that is wrong, wherever they are", async () => {
		const work = structuredClone(sample);
		work.cast[0]!.person = { seed: 1, age: 6 };
		work.scenes.push({ ...work.scenes[0]!, id: "far", title: "", beats: [] });
		work.scenes[2]!.stage = "castle";
		Object.assign(work.scenes[1]!.beats[0]!.events[1]!, { to: "castle" });
		const { user, now } = await opened(work);
		expect(now().faults.map(({ of }) => of)).toEqual([
			"grandmother",
			"e9",
			"far",
		]);
		const list = async () => {
			await user.click(button(/^間違いが3つあります/));
			return within(screen.getByRole("dialog", { name: "直す所" }));
		};
		await user.click(screen.getByRole("tab", { name: /AI に頼む/ }));
		// (The second time it is selected already.)
		for (const _ of [1, 2]) {
			const wrong = (await list()).getByRole("button", {
				name: /^2\. 土手へ運ぶ：歩く.*castle/,
			});
			await user.click(wrong);
			expect(screen.queryByRole("dialog")).toBeNull();
			expect(card("e9")).toHaveFocus();
			expect(card("e9")).toBeVisible();
			expect(card("e9")).toHaveAttribute("aria-expanded", "true");
		}
		await user.click(
			(await list()).getByRole("button", { name: /^おばあさん/ }),
		);
		expect(button(/^おばあさん 人/)).toHaveFocus();
		expect(field("年齢の値")).toBeVisible();
		await user.click((await list()).getByRole("button", { name: /^3\./ }));
		expect(button(/^3\. （題がありません）/)).toHaveFocus();
		await user.selectOptions(field("舞台"), "川辺");
		await user.click(button(/^間違いが2つあります/));
		await user.click(button("閉じる"));
		expect(button(/^間違いが2つあります/)).toBeVisible();
	});

	it("are played with the parts that there are now only once somebody says so", async () => {
		const madeWith = { ...sample.madeWith!, people: 99 };
		const { user, now, saved, asked, stage, session } = await opened({
			...sample,
			madeWith: { ...madeWith, stages: { "river-bank": 99 } },
		});
		const other = () =>
			within(document.querySelector<HTMLElement>(".room")!).getByRole("status");
		expect(other()).toHaveTextContent(/今と違う版の部品で作られています/);
		expect(button(/^間違いが2つあります/)).toBeVisible();
		await user.click(button(/^おばあさん 人/));
		expect(screen.getByText(/人の作り手の版99で作られていて/)).toBeVisible();
		// It can be written on meanwhile.
		await user.click(button(/2\. 土手へ運ぶ/));
		await user.click(field("前の場面の続きから始める"));
		expect(now().work.scenes[1]!.begins).toEqual({
			at: { grandmother: "shallows", peach: "shallows" },
		});
		await user.click(field("前の場面の続きから始める"));
		await user.click(button(/^おばあさん 人/));
		// Beside the person, and on the picture: either does for all of it.
		expect(
			screen.getAllByRole("button", { name: "今の版に替える" }),
		).toHaveLength(2);
		await user.click(within(other()).getByRole("button"));
		expect(JSON.stringify(now().work)).toBe(JSON.stringify(sample));
		expect(now().faults).toEqual([]);
		expect(stage.host.now().state).toBe("ready");
		await saved();
		expect(asked.at(-1)).toBe("今の版の部品に替えた");
		await act(() => session.goTo("before"));
		expect(other()).toHaveTextContent(/今と違う版の部品/);
	});

	it("are sent to a mark that is chosen on the picture", async () => {
		const { user, now } = await opened();
		expect(screen.queryByRole("button", { name: "土手の上" })).toBeNull();
		await user.click(card("e4"));
		await user.click(button("土手の上"));
		expect(now().work.scenes[0]!.beats[1]!.events[0]).toMatchObject({
			to: "bank",
		});
		expect(button("土手の上")).toHaveAttribute("aria-pressed", "true");
		await user.click(card("e3"));
		await user.click(button("土手の上"));
		expect(now().work.scenes[0]!.beats[0]!.events[2]).toMatchObject({
			at: "bank",
		});
		// A second press closes the card.
		await user.click(card("e3"));
		expect(screen.queryByRole("button", { name: "土手の上" })).toBeNull();
	});
});

describe("scenes and cast", () => {
	it("are moved, begun anew and taken out", async () => {
		const { user, now, stage } = await opened();
		await user.click(button(/2\. 土手へ運ぶ/));
		expect(stage.host.now().scene).toBe("home");
		await user.click(field("前の場面の続きから始める"));
		expect(now().work.scenes[1]!.begins).toEqual({
			at: { grandmother: "shallows", peach: "shallows" },
		});
		await user.selectOptions(field("おばあさん"), "出ない");
		expect(now().work.scenes[1]!.begins).toEqual({ at: { peach: "shallows" } });
		await user.click(field("前の場面の続きから始める"));
		await user.clear(field("場面の題"));
		await user.click(button("前へ"));
		expect(now().work.scenes.map(({ id }) => id)).toEqual(["home", "river"]);
		await user.click(button("後へ"));
		await user.selectOptions(field("舞台"), "川辺");
		await user.click(button("場面を消す"));
		expect(now().work.scenes.map(({ id }) => id)).toEqual(["river"]);
		await user.click(button(/1\. 川へ流れてきた桃/));
		await user.click(button("場面を消す"));
		expect(screen.getByText(/ここに脚本を書けます/)).toBeVisible();
	});

	it("begin with a lamp that is off at night only if that is said, and forget it with the stage", async () => {
		const { user, now } = await opened();
		const begins = () => now().work.scenes[0]!.begins as { are?: unknown };
		await user.click(button(/1\. 川へ流れてきた桃/));
		await user.selectOptions(field("舞台"), "いまの台所");
		expect(field("灯りの様子")).toHaveDisplayValue("止まっている");
		await user.selectOptions(field("時刻"), "夜");
		expect(field("灯りの様子")).toHaveDisplayValue("ついている");
		expect(begins().are).toBeUndefined();
		await user.selectOptions(field("灯りの様子"), "止まっている");
		expect(begins().are).toEqual({ light: "off" });
		await user.selectOptions(field("灯りの様子"), "ついている");
		expect(begins().are).toBeUndefined();
		await user.selectOptions(field("灯りの様子"), "止まっている");
		await user.selectOptions(field("舞台"), "川辺");
		expect(begins().are).toBeUndefined();
	});

	it("have it made up from where they are seen, if they are new or it is asked for", async () => {
		const { user, now } = await opened();
		const seen = () => now().work.scenes.map((scene) => scene.seen);
		await user.click(button("場面を足す"));
		expect(seen()).toEqual([undefined, "by-rule", undefined]);
		const name = "見せ方";
		expect(field(name)).toHaveDisplayValue("自動で決める（舞台の前から）");
		await user.selectOptions(field(name), "見る場所を自分で決める");
		expect(seen()).toEqual([undefined, undefined, undefined]);
		await user.click(button(/1\. 川へ流れてきた桃/));
		await user.selectOptions(field(name), "自動で決める（舞台の前から）");
		expect(seen()).toEqual(["by-rule", undefined, undefined]);
		expect(now().faults).toEqual([]);
	});

	it("are told as a film is, with whom each is turned to and a picture of anything", async () => {
		const { user, now } = await opened();
		const scene = () => now().work.scenes[0]!;
		const last = () => scene().beats[2]!.events[0]!;
		const film = "映画のように撮る";
		await user.click(button(/1\. 川へ流れてきた桃/));
		await user.selectOptions(field("見せ方"), film);
		await user.selectOptions(field("おばあさんの向き"), "桃");
		expect(scene().begins).toMatchObject({ faces: { grandmother: "peach" } });
		await user.click(card("e4"));
		await user.click(button("見る場所"));
		await user.selectOptions(field("だれを・何を"), "おばあさん");
		await user.selectOptions(field("いっしょに写す相手"), "桃");
		await user.selectOptions(field("高さ"), "見上げて");
		await user.click(field("画面を揺らす"));
		expect(last()).toMatchObject({
			...{ do: "shot", on: "grandmother", with: "peach" },
			...{ height: "low", shakes: true },
		});
		expect(now().faults).toEqual([]);
		// It can be told the other way again, and nothing is left that belongs to a film alone.
		await user.click(button(/1\. 川へ流れてきた桃/));
		await user.selectOptions(field("見せ方"), "自動で決める（舞台の前から）");
		expect(scene().begins).not.toHaveProperty("faces");
		expect(last()).toEqual({
			...{ id: last().id, do: "shot", on: "grandmother", how: "push-in" },
		});
		expect(now().faults).toEqual([]);
	});

	it("startle somebody, who starts back or falls down", async () => {
		const { user, now } = await opened();
		await user.click(card("e4"));
		await user.click(button("驚く動き"));
		await user.selectOptions(field("どう驚く"), "腰を抜かす");
		const { work, faults } = now();
		expect(work.scenes[0]!.beats[2]!.events).toMatchObject([
			{ do: "startle", who: "grandmother", how: "down" },
		]);
		expect(faults).toEqual([]);
	});

	it("do something with their hands alone, to somebody or as they stand", async () => {
		const { user, now } = await opened();
		await user.click(card("e4"));
		await user.click(button("身ぶり"));
		const last = () => now().work.scenes[0]!.beats[2]!.events[0]!;
		const own = { do: "gesture", who: "grandmother" };
		expect(last()).toMatchObject({ ...own, how: "bow" });
		await user.selectOptions(field("だれに・何に"), "桃");
		await user.selectOptions(field("どの身ぶり"), "指さす");
		expect(last()).toMatchObject({ ...own, how: "point", to: "peach" });
		expect(now().faults).toEqual([]);
	});

	it("cast a spell at somebody, on their own palm, or from the sky", async () => {
		const { user, now, session, saved } = await opened();
		await user.click(card("e4"));
		await user.click(button("魔法"));
		const last = () => now().work.scenes[0]!.beats[2]!.events[0]!;
		const own = { do: "cast", who: "grandmother", how: "fire" };
		// (There is nobody else: at the peach, then.)
		expect(last()).toMatchObject({ ...own, on: "peach" });
		expect(now().faults).toEqual([]);
		await user.click(field("煙"));
		fireEvent.change(field("煙の値"), { target: { value: "0.2" } });
		fireEvent.blur(field("煙の値"));
		expect(last()).toMatchObject({ values: { smoke: 0.2 } });
		// Another spell has values of its own.
		await user.selectOptions(field("どの魔法"), "氷");
		expect(last()).toMatchObject({ ...own, how: "ice", on: "peach" });
		expect(last()).not.toHaveProperty("values");
		await user.selectOptions(field("何に向けて"), "向けない（手の上）");
		expect(last()).not.toHaveProperty("on");
		expect(now().faults).toEqual([]);
		// What nobody casts comes down on something.
		await user.selectOptions(field("だれが"), "ひとりでに降る");
		expect(last()).not.toHaveProperty("who");
		expect(last()).toHaveProperty("on");
		expect(now().faults).toEqual([]);
		expect(screen.queryByText("向けない（手の上）")).toBeNull();
		// One of them makes a thing of whoever it is cast at, and it is said which; the others do not ask.
		expect(screen.queryByLabelText("何に変える")).toBeNull();
		await user.selectOptions(field("どの魔法"), "変身");
		// (All that there is is in the scene already.)
		const charm = { id: "charm", name: "守り", prop: "giant-peach" };
		act(() => void session.edit([{ op: "addProp", thing: charm }]));
		await user.selectOptions(field("何に変える"), "守り");
		expect(last()).toHaveProperty("into", "charm");
		await user.selectOptions(field("どの魔法"), "火の玉");
		expect(last()).not.toHaveProperty("into");
		expect(now().faults).toEqual([]);
		await saved();
	});

	it("shows the cards of the scene that is played", async () => {
		const { stage } = await opened();
		act(() => {
			stage.host.play();
			stage.host.to(stage.host.now().times.get("e9")!.from + 0.5);
		});
		expect(card("e9").closest("li")).toHaveAttribute("data-now", "true");
		act(() => {
			stage.host.stop();
			stage.host.to(0);
		});
		expect(card("e9")).toBeVisible();
	});

	it("has people as they are asked for, or left to whoever makes them", async () => {
		const { user, now, session, saved } = await opened();
		const person = () => now().work.cast[0]!.person;
		await user.click(button(/^おばあさん 人/));
		await user.selectOptions(field("髪の色"), "白");
		expect(person()).toMatchObject({ look: { hair: "white" } });
		await user.selectOptions(field("髪の色"), "おまかせ");
		expect(person()).not.toHaveProperty("look");
		await user.click(field("年齢"));
		expect(person()).not.toHaveProperty("age");
		await user.click(field("年齢"));
		await saved();
		// However far it is moved, that is one change, made when it is let go.
		const { revision } = session.now().saved;
		for (const value of ["40", "35", "30"])
			fireEvent.change(field("年齢の値"), { target: { value } });
		expect(screen.getByText("30")).toBeVisible();
		expect(person()).not.toMatchObject({ age: 30 });
		fireEvent.pointerUp(field("年齢の値"));
		fireEvent.blur(field("年齢の値"));
		expect(person()).toMatchObject({ age: 30 });
		await saved();
		expect(session.now().saved.revision).toBe(revision + 1);
		await user.click(button("おまかせの所を変える"));
		expect(person()).toMatchObject({ seed: 13 });
	});

	it("has things as large and of such a kind as they are asked for", async () => {
		const { user, now } = await opened(emptyWork());
		await user.click(button("箱を足す"));
		const thing = () => now().work.props[0]!;
		expect(thing()).not.toHaveProperty("values");
		expect(screen.getByText("ふつう（0.6）")).toBeVisible();
		await user.selectOptions(field("蓋"), "丸い");
		await user.click(field("幅"));
		const wide = field("幅の値");
		expect(wide).toHaveValue("0.6");
		fireEvent.change(wide, { target: { value: "0.4" } });
		// (It is made anew only when it is let go.)
		expect(thing().values).toEqual({ lid: "round", wide: 0.6 });
		fireEvent.pointerUp(wide);
		expect(thing().values).toEqual({ lid: "round", wide: 0.4 });
		await user.selectOptions(field("蓋"), "平ら");
		expect(thing().values).toEqual({ wide: 0.4 });
		await user.click(field("幅"));
		expect(thing()).not.toHaveProperty("values");
		await user.selectOptions(field("材料"), "漆塗り");
		await user.selectOptions(field("種類"), "やかん");
		expect(thing()).toMatchObject({ prop: "kettle" });
		expect(thing()).not.toHaveProperty("values");
		expect(screen.queryByLabelText("蓋")).toBeNull();
		expect(now().faults).toEqual([]);
	});

	it("has a board that says what is typed, once that is done", async () => {
		const { user, now } = await opened(emptyWork());
		await user.click(button("黒板・ホワイトボードを足す"));
		const values = () => now().work.props[0]!.values;
		const words = field("書いてある文");
		expect(words).toHaveAttribute("maxlength", "240");
		await user.type(words, "今日の{enter}予定");
		expect(values()).toBeUndefined();
		await user.tab();
		expect(values()).toEqual({ words: "今日の\n予定" });
		await user.selectOptions(field("書き方"), "なぐり書き");
		expect(values()).toEqual({ words: "今日の\n予定", hand: "scrawl" });
		// To look at it asks for nothing.
		await user.click(words);
		await user.tab();
		expect(values()).toEqual({ words: "今日の\n予定", hand: "scrawl" });
		await user.clear(words);
		await user.tab();
		expect(values()).toEqual({ hand: "scrawl" });
		expect(now().faults).toEqual([]);
	});

	it("puts a thing right that cannot be had as it is asked for", async () => {
		const work = emptyWork();
		work.props.push({
			id: "box",
			name: "箱",
			prop: "chest",
			values: { wide: 3, lid: "round" },
		});
		const { user, now } = await opened(work);
		await user.click(button(/^箱 /));
		expect(screen.getByText(/箱の幅は0.25〜0.65です/)).toBeVisible();
		await user.click(button("使える値に直す"));
		expect(now().faults).toEqual([]);
		expect(now().work.props[0]!.values).toEqual({ wide: 0.65, lid: "round" });
	});

	it("takes somebody out with all that they do", async () => {
		const { user, now } = await opened();
		await user.click(button(/^おばあさん 人/));
		await user.click(button("消す"));
		expect(now().work.cast).toEqual([]);
		expect(now().faults).toEqual([]);
		await user.click(button(/^桃 大きな桃/));
		await user.selectOptions(field("種類"), "大きな桃");
		expect(field("名前")).toHaveValue("桃");
		// Somebody new comes into the scene that is open, where there is room.
		await user.click(button("人を足す"));
		expect(now().work.scenes[0]!.begins).toMatchObject({
			at: { p1: expect.any(String) },
		});
		expect(now().faults).toEqual([]);
	});

	it("says what is wrong with a person", async () => {
		const work = structuredClone(sample);
		work.cast[0]!.person = { seed: 1, age: 6 };
		const { user } = await opened(work);
		await user.click(button(/^おばあさん 人/));
		expect(screen.getByText(/使えない物があります/)).toBeVisible();
	});
});

describe("above the work", () => {
	it("goes back and forward, and to any version", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () =>
				Response.json({
					head: 3,
					versions: [
						{
							id: 2,
							parent: 1,
							by: "ai",
							says: "驚かせた",
							madeAt: "2026-12-25T03:00:00.000Z",
						},
						{
							id: 3,
							parent: 1,
							by: "person",
							says: "",
							madeAt: "2026-12-25T03:00:00.000Z",
						},
					],
				}),
			),
		);
		const { user, now, session, saved } = await opened();
		expect(button("取り消す")).toBeDisabled();
		await user.click(card("e6"));
		await user.click(button("消す"));
		await saved();
		await user.click(button("取り消す"));
		await waitFor(() => expect(now().work).toEqual(sample));
		await user.click(button("やり直す"));
		await waitFor(() => expect(now().work).not.toEqual(sample));
		await user.click(button("履歴"));
		const list = await screen.findByRole("dialog", { name: "履歴" });
		expect(await within(list).findByText("今の版")).toBeVisible();
		expect(within(list).getByText("はじまり")).toBeVisible();
		const goTo = vi.spyOn(session, "goTo").mockResolvedValue();
		await user.click(
			within(list).getByRole("button", { name: "この版にする" }),
		);
		expect(goTo).toHaveBeenCalledWith(2);
		await user.click(within(list).getByRole("button", { name: "閉じる" }));
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("tells when the history cannot be read", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response(null, { status: 500 })),
		);
		const { user } = await opened();
		await user.click(button("履歴"));
		expect(await screen.findByText(/履歴を読めませんでした/)).toBeVisible();
	});

	it("tells how large the page is before it is exported", async () => {
		const answers = [
			Response.json({ work: 1_640, rest: 3_912_000 }),
			new Response(null, { status: 500 }),
		];
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => answers.shift()!),
		);
		const { user, saved } = await opened();
		await user.click(button("HTML に書き出す"));
		expect(await screen.findByText("1.6 KB")).toBeVisible();
		expect(screen.getByText("3.9 MB")).toBeVisible();
		const save = screen.getByRole("link", { name: "保存する" });
		expect(save).toHaveAttribute("href", "/api/works/w1/page");
		save.addEventListener("click", (event) => event.preventDefault());
		await user.click(save);
		expect(screen.queryByRole("dialog")).toBeNull();
		await user.type(field("作品の題"), "。");
		await user.tab();
		await saved();
		await user.click(button("HTML に書き出す"));
		expect(await screen.findByText("書き出せませんでした。")).toBeVisible();
	});

	it("tells whether the work is saved", async () => {
		const { user, gate } = await opened();
		expect(screen.getByText("保存しました")).toBeVisible();
		gate.until = Promise.reject(new TypeError("no connection"));
		gate.until.catch(() => {});
		await user.type(field("作品の題"), "！");
		await user.tab();
		expect(await screen.findByText("サーバーにつながりません")).toBeVisible();
		const leaving = new Event("beforeunload", { cancelable: true });
		window.dispatchEvent(leaving);
		expect(leaving.defaultPrevented).toBe(true);
		gate.until = undefined;
		// It is looked after as soon as somebody comes back to the page.
		document.dispatchEvent(new Event("visibilitychange"));
		expect(await screen.findByText("保存しました")).toBeVisible();
	});
});

describe("what is asked of each kind of event", () => {
	it("is chosen from what there is in the scene", async () => {
		const { user, now, session } = await opened(samples[1]);
		const [grandmother, grandfather] = ["grandmother", "grandfather"] as const;
		const kinds = [
			[
				{ do: "drift", what: "peach", along: "river-flow" },
				["どの流れに", "速さ"],
			],
			[{ do: "shot", shot: "medium" }, ["撮り方", "見る場所"]],
			[
				{ do: "shot", how: "face", on: grandmother },
				["撮り方", "だれを", "どちら側から"],
			],
			[
				{ do: "light", how: "spotlight", on: grandmother },
				["演出", "照らす相手"],
			],
			[{ do: "sit", who: grandmother, on: "step-edge" }, ["何に座る"]],
			[
				{ do: "together", who: grandmother, with: grandfather, how: "hug" },
				["だれと", "何をする"],
			],
			[
				{ do: "give", who: grandmother, what: "peach", to: grandfather },
				["だれに"],
			],
		] as const;
		const [river, , house] = now().work.scenes;
		for (const [event, labels] of kinds) {
			const own =
				"along" in event || event.do === "shot" || event.do === "light"
					? river!
					: house!;
			await act(async () =>
				session.edit([
					{ op: "addBeat", to: own.id, beat: { events: [event] } },
				]),
			);
			const made = now()
				.work.scenes.find(({ id }) => id === own.id)!
				.beats.at(-1)!.events[0]!;
			if (own === house)
				await user.click(document.getElementById("scene-house")!);
			await user.click(card(made.id));
			for (const label of labels) {
				const { length } = field(label).querySelectorAll("option");
				expect(length, `${event.do} ${label}`).toBeGreaterThan(0);
			}
		}
	});

	it("has a shot taken in another way, of somebody or of all, and stand still again", async () => {
		const { user, now } = await opened(samples[1]);
		await user.click(document.getElementById("add-shot")!);
		const made = () => {
			const { events } = now().work.scenes[0]!.beats.at(-1)!;
			const { id: _, ...event } = events[0]!;
			return event;
		};
		expect(made()).toMatchObject({ do: "shot" });
		const { shot } = made() as { shot: string };
		expect(screen.queryByLabelText("だれを")).toBeNull();
		await user.selectOptions(field("撮り方"), "ゆっくり寄っていく");
		expect(made()).toEqual({ do: "shot", shot, how: "push-in" });
		await user.selectOptions(field("撮り方"), "歩く人に付いていく");
		expect(made()).toEqual({
			do: "shot",
			shot,
			how: "follow",
			on: "grandmother",
		});
		await user.selectOptions(field("どちら側から"), "おまかせ");
		expect(made()).toEqual({ do: "shot", how: "follow", on: "grandmother" });
		await user.selectOptions(field("だれを"), "おばあさん");
		expect(made()).toMatchObject({ on: "grandmother" });
		expect(now().faults).toEqual([]);
		await user.selectOptions(field("撮り方"), "動かさない");
		expect(Object.keys(made()).toSorted()).toEqual(["do", "shot"]);
		expect(now().faults).toEqual([]);
	});

	it("edits lighting overrides and clears target for off/auto", async () => {
		const { user, now } = await opened(samples[1]);
		await user.click(document.getElementById("add-light")!);
		const [river] = now().work.scenes;
		const added = river!.beats.at(-1)!.events[0]!;
		expect(added.do).toBe("light");
		await user.selectOptions(field("照らす相手"), "");
		expect(
			(now().work.scenes[0]!.beats.at(-1)!.events[0] as { on?: string }).on,
		).toBeUndefined();
		await user.selectOptions(field("演出"), "off");
		expect(
			now().work.scenes[0]!.beats.at(-1)!.events[0] as {
				how: string;
				on?: string;
			},
		).toMatchObject({ how: "off" });
		expect(screen.queryByLabelText("照らす相手")).toBeNull();
		await user.selectOptions(field("演出"), "radiant");
		expect(field("照らす相手")).toBeTruthy();
	});

	it("tells what a stage has in the place of what finds no room", async () => {
		const [scene] = structuredClone(sample).scenes;
		const values = {
			trees: "corners",
			centre: "fountain",
			benches: 6,
			bins: 6,
			planters: 6,
			bollards: 6,
			tables: 6,
		};
		const { user } = await opened({
			...emptyWork(),
			stages: { quay: { name: "混んだ岸", like: "stone-quay", values } },
			scenes: [{ ...scene!, stage: "quay", begins: { at: {} }, beats: [] }],
		});
		await user.click(document.getElementById(`scene-${scene!.id}`)!);
		expect(screen.getByText(/場所が足りません/)).toHaveTextContent(
			/ベンチの数 \d/,
		);
	});
});

describe("going to watch it", () => {
	it("waits until all is saved, and stays if that cannot be done", async () => {
		const { user, gate, session } = await opened();
		const link = screen.getByRole("link", { name: "見る" });
		// (A page is not gone to in a test, but a place on it is.)
		link.setAttribute("href", "#watched");
		gate.until = Promise.reject(new TypeError("no connection"));
		gate.until.catch(() => {});
		await user.type(field("作品の題"), "！");
		await user.click(link);
		expect(await screen.findByText("サーバーにつながりません")).toBeVisible();
		expect(window.location.hash).toBe("");
		gate.until = undefined;
		await user.click(link);
		await waitFor(() => expect(window.location.hash).toBe("#watched"));
		expect(session.unsaved()).toBe(false);
		window.location.hash = "";
	});
});

describe("somebody else at the same work", () => {
	it("does not get what is written here into a card of theirs", async () => {
		const { user, others, gate, saved, opened: kept } = await opened();
		const door = Promise.withResolvers<void>();
		gate.until = door.promise;
		await user.click(button("語り"));
		await user.type(field("文"), "ここ");
		others([
			{
				op: "addBeat",
				to: "river",
				beat: { events: [{ do: "narrate", text: "よそ" }] },
			},
		]);
		door.resolve();
		await waitFor(() => expect(card("e13")).toHaveTextContent("ここ"));
		expect(field("文")).toHaveFocus();
		await user.type(field("文"), "だけ");
		await user.tab();
		await saved();
		const texts = Object.fromEntries(
			kept().work.scenes[0]!.beats.flatMap(({ events }) =>
				events.map((it) => [it.id, "text" in it && it.text]),
			),
		);
		expect(texts).toMatchObject({ e12: "よそ", e13: "ここだけ" });
	});
});

describe("the state of saving", () => {
	it("is told as it is while something is being written", async () => {
		const { user } = await opened();
		const state = () => document.querySelector(".state")!.textContent;
		expect(state()).toBe("保存しました");
		await user.type(field("作品の題"), "！");
		expect(state()).toBe("保存しています");
		// (Taken back by hand, nothing is left to be saved.)
		await user.type(field("作品の題"), "{Backspace}");
		await user.tab();
		expect(state()).toBe("保存しました");
	});
});

describe("new people", () => {
	it("are nobody who is there already", async () => {
		const { user, now } = await opened(emptyWork());
		for (let i = 0; i < 2; i++) await user.click(button("人を足す"));
		await user.click(screen.getByRole("button", { name: /^人1/ }));
		await user.click(button("消す"));
		await user.click(button("人を足す"));
		expect(now().work.cast.map(({ name, person }) => [name, person])).toEqual([
			["人2", { seed: 2 }],
			["人3", { seed: 3 }],
		]);
	});
});

describe("going elsewhere", () => {
	it("is asked about while something could not be saved", async () => {
		const { user, gate, session } = await opened();
		gate.until = Promise.reject(new TypeError("no connection"));
		gate.until.catch(() => {});
		await user.type(field("作品の題"), "！");
		await user.click(screen.getByRole("link", { name: "作品一覧" }));
		const dialog = await screen.findByRole("dialog", {
			name: "まだ保存できていません",
		});
		await user.click(
			within(dialog).getAllByRole("button", { name: "ここに残る" }).at(-1)!,
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(field("作品の題")).toHaveValue("桃を拾う！");
		await user.click(screen.getByRole("link", { name: "作品一覧" }));
		await user.click(
			await screen.findByRole("button", { name: "保存せずに移る" }),
		);
		expect(session.unsaved()).toBe(true);
	});
});

describe("asking for a change", () => {
	it("shows what was changed, and takes it back", async () => {
		const { user, now, asked } = await opened();
		await user.click(card("e6"));
		await user.click(screen.getByRole("tab", { name: /AI に頼む/ }));
		expect(screen.getByText(/「せりふ」のカード/)).toBeVisible();
		await user.click(button("このセリフをもっと驚いた感じに。"));
		await user.click(button("頼む"));
		expect(await screen.findByText(/驚きを強めました。/)).toHaveTextContent(
			"用意が無くてできなかった物：踊り",
		);
		expect(asked).toEqual(["このセリフをもっと驚いた感じに。 e6"]);
		expect(field("どう直しますか")).toHaveValue("");
		expect(card("e6").closest("li")).toHaveAttribute("data-changed", "true");
		const told = screen.getByText(/驚きを強めました。/).closest("div")!;
		await user.click(within(told).getByRole("button", { name: "取り消す" }));
		await waitFor(() => expect(now().work).toEqual(sample));
	});

	it("waits, with nothing to be touched meanwhile, and can be given up", async () => {
		const { user, gate } = await opened();
		gate.until = new Promise(() => {});
		await user.click(screen.getByRole("tab", { name: /AI に頼む/ }));
		expect(button("頼む")).toBeDisabled();
		await user.type(field("どう直しますか"), "短くして");
		await user.click(button("頼む"));
		expect(await screen.findByRole("timer")).toHaveTextContent("0秒");
		await waitFor(
			() => expect(screen.getByRole("timer")).toHaveTextContent("1秒"),
			{ timeout: 2000 },
		);
		expect(document.querySelector(".side")).toHaveAttribute("inert");
		expect(screen.getByText("AI が書いています")).toBeVisible();
		await user.click(button("やめる"));
		expect(await screen.findByText("やめました。")).toBeVisible();
		expect(field("どう直しますか")).toHaveValue("短くして");
		await user.click(button("閉じる"));
		expect(screen.queryByText("やめました。")).toBeNull();
	});

	it("knows what is selected", async () => {
		const { user } = await opened();
		await user.click(screen.getByRole("tab", { name: /AI に頼む/ }));
		expect(screen.getByText(/カードや人を選んでから/)).toBeVisible();
		await user.click(button(/^桃 大きな桃/));
		expect(screen.getByText(/選んでいる桃のこと/)).toBeVisible();
		await user.click(button(/1\. 川へ流れてきた桃/));
		expect(
			screen.getByText(/選んでいる場面「川へ流れてきた桃」/),
		).toBeVisible();
	});
});

describe("what is said while it is watched", () => {
	const say = async (
		user: Awaited<ReturnType<typeof opened>>["user"],
		words: string,
	) => {
		await user.type(field("観ながら言う"), words);
		await user.click(button("言う"));
	};

	it("is done at once if it is an order, and changes nothing of the work", async () => {
		const { user, stage, asked } = await opened();
		await say(user, "もう一度");
		await say(user, "上から見せて");
		expect(stage.told).toEqual(["again", "view"]);
		expect(field("観ながら言う")).toHaveValue("");
		stage.can.obey = false;
		await say(user, "次の場面へ");
		expect(screen.getByText(/それはできません/)).toBeVisible();
		expect(asked).toEqual([]);
	});

	it("has what comes later written anew while the show waits, and goes on with what is asked besides", async () => {
		const { user, stage, asked, now, besides } = await opened();
		besides.order = { do: "leave" };
		act(() => stage.host.again("e4"));
		act(() => stage.host.to(stage.host.now().second + 0.1));
		await say(user, "もっと驚かせて");
		await waitFor(() =>
			expect(stage.told).toEqual(["hold", "release", "leave"]),
		);
		expect(asked).toEqual(["もっと驚かせて river b2"]);
		expect(JSON.stringify(now().work)).toContain("ひゃあ、桃！");
		expect(screen.getByText(/驚きを強めました。/)).toBeVisible();
		expect(field("観ながら言う")).toHaveValue("");
	});

	it("leaves the show as it was when it cannot be done, or is given up", async () => {
		const { user, stage, now, gate } = await opened();
		// (What would be changed has been seen.)
		act(() => stage.host.to(stage.host.now().times.get("e6")!.to));
		await say(user, "驚かせて");
		expect(await screen.findByText(/入れられません。/)).toBeVisible();
		expect(now().work).toEqual(sample);
		expect(field("観ながら言う")).toHaveValue("驚かせて");
		gate.until = new Promise(() => {});
		await user.click(button("言う"));
		await user.click(await screen.findByRole("button", { name: "やめる" }));
		await waitFor(() =>
			expect(stage.told).toEqual(["hold", "release", "hold", "release"]),
		);
		expect(field("観ながら言う")).toBeEnabled();
	});
});

describe("two in the house", () => {
	it("open what is on the table and hand over what was in it, by the cards alone", async () => {
		const { user, now } = await opened(emptyWork());
		for (const name of ["おばあさん", "おじいさん"]) {
			await user.click(button("人を足す"));
			await user.clear(field("名前"));
			await user.type(field("名前"), name);
		}
		await user.click(button("大きな桃を足す"));
		await user.click(button("赤ん坊を足す"));
		await user.click(button("場面を足す"));
		await user.selectOptions(field("舞台"), "昔の家");
		await user.selectOptions(field("おばあさん"), "台の前");
		await user.selectOptions(field("おじいさん"), "台の前の隣");
		await user.selectOptions(field("大きな桃"), "台の前");
		// (Nobody is in a thing, and no thing in itself.)
		const inPeach = { name: "大きな桃の中" };
		const options = (name: string) =>
			within(field(name)).queryAllByRole("option", inPeach);
		expect(options("おじいさん")).toEqual([]);
		expect(options("大きな桃")).toEqual([]);
		await user.selectOptions(field("赤ん坊"), "大きな桃の中");
		expect(now().faults).toEqual([]);
		// It opens by itself, alone or as somebody puts out their hands to it.
		await user.click(button("ひとりでに開く"));
		const opens = () => now().work.scenes[0]!.beats[0]!.events[0]!;
		expect(opens()).toEqual({ id: opens().id, do: "comeOpen", what: "t1" });
		await user.selectOptions(field("手を伸ばす人"), "おばあさん");
		expect(opens()).toMatchObject({ who: "p1" });
		expect(now().faults).toEqual([]);
		await user.selectOptions(field("手を伸ばす人"), "いない");
		expect(opens()).not.toHaveProperty("who");
		await user.click(button("取り消す"));
		await user.click(button("取り消す"));
		await user.click(button("取り消す"));
		await user.click(button("開ける"));
		await user.click(button("拾う"));
		await user.selectOptions(field("何を"), "赤ん坊");
		await user.click(button("渡す"));
		await user.click(button("表情"));
		await user.selectOptions(field("だれが"), "おじいさん");
		await user.selectOptions(field("表情"), "笑う");
		expect(now().faults).toEqual([]);
		const [scene] = now().work.scenes;
		expect(
			scene!.beats.flatMap(({ events }) =>
				events.map(({ id: _, ...event }) => event),
			),
		).toMatchObject([
			{ do: "open" },
			{ do: "pickUp" },
			{ do: "give" },
			{ do: "feel", mood: "laughing" },
		]);
		// Begun with its own places, a scene that goes on has what was taken out of the peach where that is by then.
		await user.click(button("場面を足す"));
		await user.click(field("前の場面の続きから始める"));
		expect(now().work.scenes[1]!.begins).toMatchObject({
			at: { t1: "table", t2: "beside" },
		});
		expect(now().faults).toEqual([]);
	});

	it("use what they have, for what it is there for and on what that can be done to", async () => {
		const { user, now, saved } = await opened(emptyWork());
		for (const name of ["おばあさん", "おじいさん"]) {
			await user.click(button("人を足す"));
			await user.clear(field("名前"));
			await user.type(field("名前"), name);
		}
		for (const name of ["カップ", "紙", "包丁", "かご"])
			await user.click(button(`${name}を足す`));
		await user.click(button("場面を足す"));
		await user.selectOptions(field("舞台"), "昔の家");
		await user.selectOptions(field("おばあさん"), "台の前");
		await user.selectOptions(field("おじいさん"), "台の前の隣");
		for (const [name, mark] of [
			["カップ", "台の前の隣"],
			["紙", "台の前"],
			["包丁", "かまどの前"],
			["かご", "上がりかまち"],
		] as const)
			await user.selectOptions(field(name), mark);
		const last = (): object => {
			const { id: _, ...event } = now()
				.work.scenes[0]!.beats.flatMap(({ events }) => events)
				.at(-1)!;
			return event;
		};
		const own = { do: "use", who: "p1" };
		await user.click(button("拾う"));
		await user.selectOptions(field("だれが"), "おばあさん");
		await user.selectOptions(field("何を"), "紙");
		// What they hold is what is used at first; and it is shown to those who watch, or to somebody.
		await user.click(button("使う"));
		expect(last()).toEqual({ ...own, what: "t2", how: "show" });
		await user.selectOptions(field("だれに見せる"), "おじいさん");
		expect(last()).toEqual({ ...own, what: "t2", how: "show", on: "p2" });
		await user.selectOptions(field("だれに見せる"), "客席");
		expect(last()).not.toHaveProperty("on");
		expect(now().faults).toEqual([]);
		// Another thing brings its own use, and nothing of what the other was done to.
		await user.selectOptions(field("だれに見せる"), "おじいさん");
		await user.selectOptions(field("何を"), "カップ");
		expect(last()).toEqual({ ...own, what: "t1", how: "drink" });
		expect(screen.queryByLabelText("だれに見せる")).toBeNull();
		expect(now().faults).toMatchObject([{ kind: "notHeld" }]);
		await user.selectOptions(field("何を"), "包丁");
		expect(last()).toMatchObject({ ...own, what: "t3", how: "cut" });
		await user.selectOptions(field("何に"), "かご");
		expect(last()).toEqual({ ...own, what: "t3", how: "cut", on: "t4" });
		await saved();
	});
});

describe("the picture", () => {
	it("is played, stopped, gone through and seen from elsewhere", async () => {
		const { user, stage } = await opened();
		await user.click(button("試写する"));
		expect(stage.host.now().playing).toBe(true);
		await user.click(button("止める"));
		fireEvent.change(field("時刻（秒）"), { target: { value: "1000" } });
		expect(button("最初から")).toBeVisible();
		await user.click(button("最初へ"));
		expect(stage.host.now().second).toBe(0);
		await user.click(button("上から"));
		expect(button("上から")).toHaveAttribute("aria-pressed", "true");
		await user.click(button("作品どおり"));
		expect(stage.host.now().shot).toBeUndefined();
		const home = stage.host.now().scenes[1]!.from;
		expect(button("前の場面へ")).toBeDisabled();
		await user.click(button("次の場面へ"));
		expect(stage.host.now().second).toBe(home);
		expect(button("次の場面へ")).toBeDisabled();
		await user.click(button("前の場面へ"));
		expect(stage.host.now().second).toBe(0);
		await user.selectOptions(field("再生の速さ"), "2倍");
		expect(stage.host.now().speed).toBe(2);
		act(() => stage.set({ lulls: [{ from: 3, to: 10 }] }));
		await user.click(button(/3\.0秒から7\.0\s*秒/));
		expect(stage.host.now().second).toBe(3);
	});

	it("tells when it cannot be drawn", async () => {
		const { editor, stage, user } = await opened();
		for (const [state, says] of [
			["making", /舞台を用意しています/],
			["lost", /絵を描く装置が使えなくなりました/],
			["failed", /舞台を描けませんでした/],
		] as const) {
			act(() => stage.set({ state }));
			expect(screen.getByText(says)).toBeVisible();
		}
		// (There is nowhere to go to in jsdom, which says so.)
		const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
		await user.click(button("開き直す"));
		quiet.mockRestore();
		editor.close();
		expect(stage.closed()).toBe(true);
	});
});

it("needs an editor around it", () => {
	const Lost = () => <p>{String(useEditor())}</p>;
	const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
	expect(() => render(<Lost />)).toThrow("There is no editor around this");
	quiet.mockRestore();
});
