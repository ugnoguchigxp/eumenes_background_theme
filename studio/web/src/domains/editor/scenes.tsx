/** The scenes of the work, one after the other, with what is settled for the one that is open. */
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
	namesIn,
	nameOf as called,
	registered,
	states,
	times,
	weathers,
	withOwn,
	type Edit,
	type State,
	type Work,
} from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { SceneSound } from "../sound/scene-sound";
import { before, Tool } from "./cards";
import {
	best,
	boxesFor,
	goesAway,
	hadIn,
	marksOf,
	placesIn,
	putAt,
	statesIn,
	statesNow,
} from "./choices";
import { useEditing, useEditor, usePlaying } from "./context";
import { Faults } from "./faults";
import { useFocusNext } from "./focus";
import { Scenery } from "./scenery";

type SceneScript = Work["scenes"][number];
const AWAY = "";
const SAME = "";
const AS_WRITTEN = "";

export function Scenes({
	open,
	onOpen,
}: {
	open: string | undefined;
	onOpen: (id: string | undefined) => void;
}) {
	const { session, host } = useEditor();
	const { judged, changed, selected } = useEditing();
	const { scenes } = judged.work;
	const seen = usePlaying(({ scene }) => scene);
	const focusNext = useFocusNext();
	/** How many things are wrong with a scene and all in it. */
	const wrongIn = ({ id, beats }: SceneScript) => {
		const own = new Set([
			id,
			...beats.flatMap((beat) => [beat.id, ...beat.events.map((it) => it.id)]),
		]);
		return judged.faults.filter(({ of }) => of !== undefined && own.has(of))
			.length;
	};
	const add = () => {
		const i = scenes.findIndex(({ id }) => id === open);
		const last = scenes[i < 0 ? scenes.length - 1 : i];
		const [made] = session.edit([newScene(judged.work, last)]) ?? [];
		if (made === undefined) return;
		onOpen(made);
		session.select(made);
		focusNext(`scene-${made}`);
	};

	return (
		<section className="panel" aria-labelledby="scenes-title">
			<header>
				<h2 id="scenes-title">場面</h2>
				<button type="button" className="small" onClick={add}>
					<Plus className="icon" aria-hidden="true" />
					場面を足す
				</button>
			</header>
			<ol className="rows">
				{scenes.map((scene, i) => {
					const wrong = wrongIn(scene);
					const { id } = scene;
					return (
						<li
							key={id}
							className="row"
							data-open={open === id}
							data-now={seen === id}
							data-changed={changed.includes(id)}
						>
							<button
								type="button"
								id={`scene-${id}`}
								className="row-head"
								aria-current={open === id}
								aria-expanded={selected === id}
								onClick={() => {
									session.select(selected === id ? undefined : id);
									if (open === id) return;
									onOpen(id);
									const first = scene.beats[0]?.events[0]?.id;
									if (first !== undefined) host.again(first);
								}}
							>
								<span>
									{i + 1}. {scene.title || "（題がありません）"}
								</span>{" "}
								<small>
									{times[scene.time]}
									{scene.weather && `・${weathers[scene.weather]}`}
									{wrong > 0 && <em>間違い {wrong}</em>}
								</small>
							</button>
							{selected === id && (
								<Settings
									scene={scene}
									i={i}
									onRemove={() => {
										const next = scenes[i + 1] ?? scenes[i - 1];
										session.edit([{ op: "remove", id }]);
										onOpen(next?.id);
										if (next) focusNext(`scene-${next.id}`);
									}}
									focusNext={focusNext}
								/>
							)}
						</li>
					);
				})}
			</ol>
			{!scenes.length && <p className="hint">場面を足すと始められます。</p>}
		</section>
	);
}

/** A scene that goes on from the one before it, or one to begin with, with all there are in it where they can be. */
function newScene(work: Work, last: SceneScript | undefined): Edit {
	const title = `場面${work.scenes.length + 1}`;
	if (last)
		return {
			op: "addScene",
			scene: {
				title,
				stage: last.stage,
				time: last.time,
				begins: "as-left",
				seen: "by-rule",
				beats: [],
			},
			place: { after: last.id },
		};
	const stage = Object.keys(registered.stages)[0]!;
	const { marks } = registered.stages[stage]!;
	const scene = (at: Record<string, string>): Edit => ({
		op: "addScene",
		scene: {
			title,
			stage,
			time: "day",
			begins: { at },
			seen: "by-rule",
			beats: [],
		},
	});
	let at: Record<string, string> = {};
	for (const { id } of [...work.cast, ...work.props]) {
		const mark = best(work, Object.keys(marks), (mark) => [
			scene({ ...at, [id]: mark }),
		]);
		if (mark !== undefined) at = { ...at, [id]: mark };
	}
	return scene(at);
}

function Settings({
	scene,
	i,
	onRemove,
	focusNext,
}: {
	scene: SceneScript;
	i: number;
	onRemove: () => void;
	focusNext: (id: string) => void;
}) {
	const { session } = useEditor();
	const { judged } = useEditing();
	const { work } = judged;
	const { id, title, stage, time, weather, begins, seen } = scene;
	const nameOf = namesIn(work);
	const change = (set: Record<string, unknown>) =>
		session.edit([{ op: "change", id, set }]);
	const opening = judged.scenes.find((it) => it.id === id)?.opening;
	const at = begins === "as-left" ? undefined : begins.at;
	const are = begins === "as-left" ? undefined : begins.are;
	const faces = begins === "as-left" ? undefined : begins.faces;
	/** What is not as it is by itself is said, and all else left out. */
	const begin = (
		at: Record<string, string>,
		are: Record<string, State> = {},
		turned = faces,
	) => {
		// (Whoever is away is turned to nobody, and nobody to them.)
		const away = [...work.cast, ...work.props].flatMap(({ id }) =>
			Object.hasOwn(at, id) ? [] : [id],
		);
		const here = Object.entries(turned ?? {}).filter(
			([who, to]) => !away.includes(who) && !away.includes(to),
		);
		change({
			begins: {
				at,
				...(Object.keys(are).length && { are }),
				...(here.length && { faces: Object.fromEntries(here) }),
			},
		});
	};
	/** What is here and has two states. */
	const changing = statesIn(work, scene).filter(
		({ id }) =>
			(at && Object.hasOwn(at, id)) || !work.props.some((it) => it.id === id),
	);
	const move = (to: number, button: string) => {
		session.edit([{ op: "move", id, place: before(work.scenes, to) }]);
		focusNext(button);
	};
	return (
		<div className="settings">
			<Faults of={id} nameOf={nameOf} />
			<div className="field">
				<label htmlFor={`title-${id}`}>場面の題</label>
				<input
					id={`title-${id}`}
					maxLength={60}
					value={title}
					onChange={(event) => session.type(id, { title: event.target.value })}
					onBlur={session.settle}
				/>
			</div>
			<Choose
				label="舞台"
				value={stage}
				options={Object.keys(withOwn(work, registered).stages).map((value) => ({
					value,
					label: nameOf(value),
				}))}
				onChoose={(value) => {
					// (Nothing is said any more of what is not there.)
					const there = statesIn(work, { stage: value, time });
					const left = Object.entries(are ?? {}).filter(([it]) =>
						there.some(({ id }) => id === it),
					);
					const said = left.length && { are: Object.fromEntries(left) };
					change({
						stage: value,
						...(are && { begins: { at, ...said } }),
					});
				}}
			/>
			<Scenery scene={scene} />
			<Choose
				label="時刻"
				value={time}
				options={Object.entries(times).map(([value, label]) => ({
					value,
					label,
				}))}
				onChoose={(value) => change({ time: value })}
			/>
			<Choose
				label="天気"
				value={weather ?? (at ? "clear" : SAME)}
				options={[
					...(at ? [] : [{ value: SAME, label: "前の場面と同じ" }]),
					...Object.entries(weathers).map(([value, label]) => ({
						value,
						label,
					})),
				]}
				onChoose={(value) => change({ weather: value === SAME ? null : value })}
			/>
			<Choose
				label="見せ方"
				value={seen ?? AS_WRITTEN}
				options={[
					{ value: AS_WRITTEN, label: "見る場所を自分で決める" },
					{ value: "by-rule", label: "自動で決める（舞台の前から）" },
					{ value: "as-film", label: "映画のように撮る" },
				]}
				onChoose={(value) => {
					// (Only in a film is it said to whom somebody is turned.)
					const { faces: _, ...rest } =
						begins === "as-left" ? { faces: undefined } : begins;
					change({
						seen: value === AS_WRITTEN ? null : value,
						...(at && value !== "as-film" && { begins: rest }),
					});
				}}
			/>
			{i > 0 && (
				<label className="check">
					<input
						type="checkbox"
						checked={!at}
						onChange={(event) =>
							event.target.checked
								? change({ begins: "as-left" })
								: begin(
										opening ? placesIn(opening) : {},
										opening && statesNow(work, scene, opening),
									)
						}
					/>
					前の場面の続きから始める
				</label>
			)}
			{at && (
				<fieldset className="places">
					<legend>始まりの立ち位置</legend>
					{[...work.cast, ...work.props].map((it) => (
						<Choose
							key={it.id}
							label={nameOf(it.id)}
							value={at[it.id] ?? AWAY}
							options={[
								{ value: AWAY, label: "出ない" },
								...("prop" in it
									? putAt(work, stage)
									: marksOf(work, stage)
								).map((value) => ({ value, label: called(value) })),
								...("prop" in it ? boxesFor(work, it.id) : []).map(
									({ id }) => ({
										value: id,
										label: `${nameOf(id)}の中`,
									}),
								),
								...work.cast
									.filter(
										({ id }) => Object.hasOwn(at, id) && hadIn(work, it.id),
									)
									.map(({ id }) => ({
										value: id,
										label: `${nameOf(id)}が${hadIn(work, it.id)}`,
									})),
							]}
							onChoose={(mark) => {
								if (mark !== AWAY) {
									// (Nothing is in a pocket but with somebody.)
									const { [it.id]: is, ...others } = are ?? {};
									const with_ = work.cast.some(({ id }) => id === mark);
									return begin(
										{ ...at, [it.id]: mark },
										is === "kept" && !with_ ? others : are,
									);
								}
								// (What they have on, or what is in it, goes with them.)
								const goes = (id: string) => id === it.id || at[id] === it.id;
								const left = <T,>(all: Record<string, T> = {}) =>
									Object.fromEntries(
										Object.entries(all).filter(([id]) => !goes(id)),
									);
								begin(left(at), left(are));
							}}
						/>
					))}
				</fieldset>
			)}
			{at && seen === "as-film" && (
				<fieldset className="places">
					<legend>始まりに向いている相手</legend>
					{work.cast
						.filter(({ id }) => Object.hasOwn(at, id))
						.map(({ id: who }) => (
							<Choose
								key={who}
								label={`${nameOf(who)}の向き`}
								value={faces?.[who] ?? SAME}
								options={[
									{ value: SAME, label: "いちばん近い人" },
									...[...Object.keys(at), ...marksOf(work, stage)]
										.filter((it) => it !== who)
										.map((value) => ({ value, label: called(value) })),
								]}
								onChoose={(to) => {
									const { [who]: _, ...others } = faces ?? {};
									begin(
										at,
										are,
										to === SAME ? others : { ...others, [who]: to },
									);
								}}
							/>
						))}
				</fieldset>
			)}
			{at &&
				work.props
					.filter(
						({ id }) =>
							goesAway(work, id) && work.cast.some((it) => it.id === at[id]),
					)
					.map(({ id: it }) => (
						<label key={it} className="check">
							<input
								type="checkbox"
								checked={are?.[it] === "kept"}
								onChange={({ target }) => {
									const { [it]: _, ...others } = are ?? {};
									begin(
										at,
										target.checked ? { ...others, [it]: "kept" } : others,
									);
								}}
							/>
							{nameOf(it)}を懐に入れておく
						</label>
					))}
			{at && changing.length > 0 && (
				<fieldset className="places">
					<legend>始まりの様子</legend>
					{changing.map(({ id: it, states: both, usual }) => (
						<Choose
							key={it}
							label={`${nameOf(it)}の様子`}
							value={are?.[it] ?? usual}
							options={both.map((value) => ({
								value,
								label: states[value],
							}))}
							onChoose={(state) => {
								const { [it]: _, ...others } = are ?? {};
								const is = both.find((one) => one === state) ?? usual;
								begin(at, is === usual ? others : { ...others, [it]: is });
							}}
						/>
					))}
				</fieldset>
			)}
			<SceneSound scene={scene} />
			<div className="tools">
				<Tool
					id={`scene-up-${id}`}
					label="前へ"
					off={i === 0}
					does={() => move(i - 1, `scene-up-${id}`)}
				>
					<ArrowUp className="icon" />
				</Tool>
				<Tool
					id={`scene-down-${id}`}
					label="後へ"
					off={i === work.scenes.length - 1}
					does={() => move(i + 2, `scene-down-${id}`)}
				>
					<ArrowDown className="icon" />
				</Tool>
				<Tool id={`scene-remove-${id}`} label="場面を消す" does={onRemove}>
					<Trash2 className="icon" />
				</Tool>
			</div>
		</div>
	);
}
