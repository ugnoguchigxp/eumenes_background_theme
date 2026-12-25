/** Whoever and whatever there is in the work, with what is asked of the one that is open. */
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import {
	choices,
	nameOf as called,
	namesIn,
	registered,
	valueOf,
	wordOf,
	type Choice,
	type Edit,
	type Work,
} from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { Tool } from "./cards";
import { placing } from "./choices";
import { useEditing, useEditor } from "./context";
import { Faults } from "./faults";
import { useFocusNext } from "./focus";

type Person = Work["cast"][number];
type Thing = Work["props"][number];
/** Nothing is asked: whoever makes the people chooses. */
const ANY = "";

export function Cast({ scene }: { scene: Work["scenes"][number] | undefined }) {
	const { session } = useEditor();
	const { judged } = useEditing();
	const { cast, props } = judged.work;
	const nameOf = namesIn(judged.work);
	const focusNext = useFocusNext();
	/** Of the next one, who shall be nobody that is there already. */
	const next = nextOf(cast);
	const add = (edit: Edit) => {
		const [id] = session.edit(placing(judged.work, edit, scene)) ?? [];
		if (id === undefined) return;
		session.select(id);
		focusNext(`name-${id}`);
	};
	const remove = (id: string) => {
		session.edit([{ op: "remove", id, deeds: true }]);
		session.select(undefined);
		focusNext("add-person");
	};
	return (
		<section className="panel" aria-labelledby="cast-title">
			<header>
				<h2 id="cast-title">人と小道具</h2>
			</header>
			<ul className="rows">
				{cast.map((it) => (
					<Row key={it.id} id={it.id} name={nameOf(it.id)} kind="人">
						<Named it={it} />
						<Traits it={it} />
						<Remove id={it.id} does={remove} />
					</Row>
				))}
				{props.map((it) => (
					<Row
						key={it.id}
						id={it.id}
						name={nameOf(it.id)}
						kind={called(it.prop)}
					>
						<Named it={it} />
						<Choose
							label="種類"
							value={it.prop}
							options={Object.keys(registered.props).map((value) => ({
								value,
								label: called(value),
							}))}
							onChoose={(prop) =>
								// (Another kind of thing has other values.)
								session.edit([
									{ op: "change", id: it.id, set: { prop, values: null } },
								])
							}
						/>
						<Values it={it} />
						<Remove id={it.id} does={remove} />
					</Row>
				))}
			</ul>
			<div className="tools">
				<Tool
					id="add-person"
					label="人を足す"
					does={() =>
						add({
							op: "addCast",
							person: {
								name: `人${next}`,
								// (Another number is somebody else.)
								person: { seed: next },
							},
						})
					}
				>
					<Plus className="icon" />
				</Tool>
				{Object.keys(registered.props).map((prop) => (
					<Tool
						key={prop}
						id={`add-${prop}`}
						label={`${called(prop)}を足す`}
						does={() =>
							add({ op: "addProp", thing: { name: called(prop), prop } })
						}
					>
						<Plus className="icon" />
					</Tool>
				))}
			</div>
		</section>
	);
}

function nextOf(cast: Work["cast"]) {
	let next = cast.length + 1;
	while (
		cast.some(
			({ name, person }) => person.seed === next || name === `人${next}`,
		)
	)
		next++;
	return next;
}

function Row({
	id,
	name,
	kind,
	children,
}: {
	id: string;
	name: string;
	kind: string;
	children: React.ReactNode;
}) {
	const { session } = useEditor();
	const { judged, selected, changed } = useEditing();
	const open = selected === id;
	const wrong = judged.faults.some(({ of }) => of === id);
	return (
		<li className="row" data-open={open} data-changed={changed.includes(id)}>
			<button
				type="button"
				id={`part-${id}`}
				className="row-head"
				aria-expanded={open}
				onClick={() => session.select(open ? undefined : id)}
			>
				<span>{name}</span>{" "}
				<small>
					{kind}
					{wrong && <em>間違い</em>}
				</small>
			</button>
			{open && <div className="settings">{children}</div>}
		</li>
	);
}

function Named({ it: { id, name } }: { it: Person | Thing }) {
	const { session } = useEditor();
	const { judged } = useEditing();
	return (
		<>
			<Faults of={id} nameOf={namesIn(judged.work)} />
			<div className="field">
				<label htmlFor={`name-${id}`}>名前</label>
				<input
					id={`name-${id}`}
					maxLength={60}
					value={name}
					onChange={(event) => session.type(id, { name: event.target.value })}
					onBlur={session.settle}
				/>
			</div>
		</>
	);
}

function Remove({ id, does }: { id: string; does: (id: string) => void }) {
	return (
		<div className="tools">
			<Tool id={`part-remove-${id}`} label="消す" does={() => does(id)}>
				<Trash2 className="icon" />
			</Tool>
		</div>
	);
}

type Nested = { [key: string]: unknown };
const at = (person: Nested, way: readonly string[]) =>
	way.reduce<unknown>((it, key) => (it as Nested | undefined)?.[key], person);
/** The same with something else at the end of the way, or with nothing there. */
export function withAt(
	person: Nested,
	[key, ...way]: readonly string[],
	value: unknown,
): Nested {
	const { [key!]: old, ...others } = person;
	const next = way.length ? withAt((old as Nested) ?? {}, way, value) : value;
	const none =
		next === undefined ||
		(typeof next === "object" && !Object.keys(next as object).length);
	return none ? others : { ...others, [key!]: next };
}

function Traits({ it: { id, person } }: { it: Person }) {
	const { session } = useEditor();
	const set = (person: Nested) =>
		session.edit([{ op: "change", id, set: { person } }]);
	return (
		<>
			{choices.map((choice) => (
				<Trait
					key={choice.way.join()}
					choice={choice}
					value={at(person, choice.way)}
					onChoose={(value) => set(withAt(person, choice.way, value))}
				/>
			))}
			<div className="tools">
				<Tool
					id={`other-${id}`}
					label="おまかせの所を変える"
					does={() => set({ ...person, seed: Number(person.seed ?? 0) + 1 })}
				>
					<RefreshCw className="icon" />
				</Tool>
			</div>
		</>
	);
}

type Asked = NonNullable<Thing["values"]>;
/** What may be asked of a thing: how large it is, and what it is like. */
function Values({ it: { id, prop, values = {} } }: { it: Thing }) {
	const { session } = useEditor();
	const set = (name: string, value: Asked[string] | undefined) => {
		const { [name]: _, ...others } = values;
		const next = value === undefined ? others : { ...others, [name]: value };
		const none = !Object.keys(next).length;
		session.edit([{ op: "change", id, set: { values: none ? null : next } }]);
	};
	const own = Object.hasOwn(registered.props, prop)
		? registered.props[prop]!.values
		: undefined;
	return Object.entries(own ?? {}).map(([name, value]) => {
		const label = valueOf(name);
		const asked = values[name];
		return "of" in value ? (
			<Choose
				key={name}
				label={label}
				value={String(asked ?? value.usual)}
				options={value.of.map((word) => ({ value: word, label: wordOf(word) }))}
				onChoose={(word) => set(name, word === value.usual ? undefined : word)}
			/>
		) : (
			<Amount
				key={name}
				choice={{ low: value.least, high: value.most, step: 0.005 }}
				label={label}
				usual={value.usual}
				value={asked}
				onChoose={(much) => set(name, much as number | undefined)}
			/>
		);
	});
}

/** Each trait can be left to whoever makes the people. */
function Trait({
	choice,
	value,
	onChoose,
}: {
	choice: Choice;
	value: unknown;
	onChoose: (value: unknown) => void;
}) {
	const { label } = choice;
	if ("kinds" in choice)
		return (
			<Choose
				label={label}
				value={value === undefined ? ANY : String(value)}
				options={[
					{ value: ANY, label: "おまかせ" },
					...choice.kinds.map(({ value, label }) => ({
						value: String(value),
						label,
					})),
				]}
				onChoose={(chosen) =>
					onChoose(
						choice.kinds.find((it) => String(it.value) === chosen)?.value,
					)
				}
			/>
		);
	return (
		<Amount choice={choice} label={label} value={value} onChoose={onChoose} />
	);
}
const middle = (low: number, high: number, step: number) =>
	Number((Math.round((low + high) / 2 / step) * step).toFixed(3));

function Amount({
	choice: { low, high, step },
	label,
	usual,
	value,
	onChoose,
}: {
	choice: Pick<Extract<Choice, { low: number }>, "low" | "high" | "step">;
	label: string;
	/** What it is if nothing is asked; without it, whoever makes them chooses. */
	usual?: number;
	value: unknown;
	onChoose: (value: unknown) => void;
}) {
	const asked = typeof value === "number";
	const left = usual ?? middle(low, high, step);
	/** While it is being moved: whoever it is about is made anew only when it is let go. */
	const [moved, move] = useState<number>();
	const settle = () => {
		move(undefined);
		if (moved !== undefined && moved !== value) onChoose(moved);
	};
	return (
		<div className="field range">
			<label>
				<input
					type="checkbox"
					checked={asked}
					onChange={(event) =>
						onChoose(event.target.checked ? left : undefined)
					}
				/>
				{label}
			</label>
			<input
				type="range"
				aria-label={`${label}の値`}
				min={low}
				max={high}
				step={step}
				disabled={!asked}
				value={moved ?? (asked ? value : left)}
				onChange={(event) => move(Number(event.target.value))}
				onPointerUp={settle}
				onKeyUp={settle}
				onBlur={settle}
			/>
			<output>
				{asked
					? (moved ?? value)
					: usual === undefined
						? "おまかせ"
						: `ふつう（${usual}）`}
			</output>
		</div>
	);
}
