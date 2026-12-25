/** What a scene's stage is like, if it takes values: whatever is asked of it makes one of the work's own out of it. */
import {
	inRoom,
	nameOf as called,
	registered,
	valueOf,
	withOwn,
	wordOf,
	type Edit,
	type Work,
} from "@shared/play";
import { useEditing, useEditor } from "./context";
import { Values } from "./values";

type SceneScript = Work["scenes"][number];
type Own = NonNullable<Work["stages"]>[string];
const own = ({ stages = {} }: Work, stage: string) =>
	Object.hasOwn(stages, stage) ? stages[stage] : undefined;

const kept = ({ stages }: Work, name: string, it: Own): Edit => ({
	op: "change",
	set: { stages: { ...stages, [name]: it } },
});
/** The scenes that go on from each other with this one: they are all on one stage. */
function runOf({ scenes }: Work, { id }: SceneScript) {
	const goesOn = (nth: number) => scenes[nth]?.begins === "as-left";
	let from = scenes.findIndex((it) => it.id === id);
	let to = from + 1;
	while (from > 0 && goesOn(from)) from--;
	while (goesOn(to)) to++;
	return scenes.slice(from, to);
}
/** A new stage of the work's own, like the one that these scenes are on, for them to be on. Those that no scene is on are left out. */
function made(
	work: Work,
	stage: string,
	values: Own["values"],
	scenes: readonly SceneScript[],
): Edit[] {
	const like = own(work, stage)?.like ?? stage;
	const on = new Set(
		work.scenes.filter((it) => !scenes.includes(it)).map((it) => it.stage),
	);
	const stages = Object.fromEntries(
		Object.entries(work.stages ?? {}).filter(([name]) => on.has(name)),
	);
	const there = withOwn({ stages }, registered).stages;
	let number = 1;
	while (there[`${like}-${number}`]) number++;
	const name = `${like}-${number}`;
	const it = { name: `${called(like)}・作品用${number}`, like };
	return [
		kept({ ...work, stages }, name, { ...it, ...(values && { values }) }),
		...scenes.map(({ id }): Edit => ({
			op: "change",
			id,
			set: { stage: name },
		})),
	];
}

export function Scenery({ scene }: { scene: SceneScript }) {
	const { session } = useEditor();
	const { work } = useEditing().judged;
	const { stage } = scene;
	const plan = withOwn(work, registered).stages[stage];
	if (!plan?.values) return null;
	const it = own(work, stage);
	const names = (it?.like ?? stage) === "room" ? inRoom : undefined;
	const there = work.scenes.filter((it) => it.stage === stage);
	const run = runOf(work, scene);
	return (
		<details className="scenery">
			<summary>{names ? "部屋のつくり" : "舞台の景色"}</summary>
			{there.length > 1 && (
				<p className="hint">
					同じ舞台の{there.length}
					つの場面が、一緒に変わります。
				</p>
			)}
			{it && (
				<div className="field">
					<label htmlFor={`stage-name-${scene.id}`}>舞台の名前</label>
					<input
						key={`${stage} ${it.name}`}
						id={`stage-name-${scene.id}`}
						maxLength={60}
						defaultValue={it.name ?? ""}
						onBlur={({ target }) => {
							const { name: before, ...rest } = it;
							const name = target.value.trim();
							if (name !== (before ?? ""))
								session.edit([
									kept(work, stage, { ...rest, ...(name && { name }) }),
								]);
						}}
					/>
				</div>
			)}
			<Values
				of={plan.values}
				values={it?.values}
				{...(names && { called: names })}
				onAsk={(values) => {
					if (!it) return session.edit(made(work, stage, values, there));
					const { values: _, ...rest } = it;
					session.edit([
						kept(work, stage, { ...rest, ...(values && { values }) }),
					]);
				}}
			/>
			{plan.instead && (
				<p className="hint" role="status">
					頼みどおりでは場所が足りません。次の値で作ります：
					{Object.entries(plan.instead)
						.map(
							([name, value]) =>
								`${(names ?? { valueOf }).valueOf(name)} ${typeof value === "number" ? value : names ? names.wordOf(name, value) : wordOf(value)}`,
						)
						.join("、")}
				</p>
			)}
			{there.length > run.length && (
				<button
					type="button"
					className="small"
					onClick={() => session.edit(made(work, stage, it?.values, run))}
				>
					{run.length > 1
						? `この場面と続きの${run.length}つだけ、別の景色にする`
						: "この場面だけ、別の景色にする"}
				</button>
			)}
		</details>
	);
}
