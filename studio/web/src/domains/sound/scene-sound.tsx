/** What goes on all the time in a scene: where one is, and the music. */
import { sounds, type Work } from "@shared/play";
import { Choose, type Option } from "../../components/ui/choose";
import { Much } from "../../components/ui/much";
import { useEditor } from "../editor/context";
import { LOUD } from "./lanes";

type SceneScript = Work["scenes"][number];
type Sounds = NonNullable<SceneScript["sound"]>;
const NONE = "";
const namesOf = (kind: "around" | "music") =>
	Object.entries(sounds).flatMap(([name, it]) =>
		it.kind === kind ? [{ value: name, label: it.label }] : [],
	);

export function SceneSound({
	scene: { id, sound = {} },
}: {
	scene: SceneScript;
}) {
	const { session } = useEditor();
	const { around = [], music } = sound;
	/** What there is, and what is here though nobody has it: it has to be taken out. */
	const all: Option[] = namesOf("around");
	for (const { sound } of around)
		if (!all.some(({ value }) => value === sound))
			all.push({ value: sound, label: `${sound}（ここには無い）` });
	const set = (next: Partial<Record<keyof Sounds, unknown>>) => {
		const { around: near, music: played } = { ...sound, ...next } as Sounds;
		const own = {
			...(near?.length && { around: near }),
			...(played && { music: played }),
		};
		session.edit([
			{
				op: "change",
				id,
				set: { sound: Object.keys(own).length ? own : null },
			},
		]);
	};
	const loudness = (label: string, loud = 0, does: (loud: number) => void) => (
		<Much
			label={`${label}の音量（dB）`}
			value={loud}
			low={LOUD[0]}
			high={LOUD[1]}
			step={1}
			onChoose={does}
		/>
	);
	const said = (sound: string, loud: number) => ({
		sound,
		...(loud && { loud }),
	});
	return (
		<fieldset className="places">
			<legend>鳴り続ける音</legend>
			{all.map(({ value, label }) => {
				const own = around.find((it) => it.sound === value);
				return (
					<div key={value} className="around">
						<label className="check">
							<input
								type="checkbox"
								checked={!!own}
								onChange={(event) =>
									set({
										around: event.target.checked
											? [...around, { sound: value }]
											: around.filter((it) => it !== own),
									})
								}
							/>
							{label}
						</label>
						{own &&
							loudness(label, own.loud, (loud) =>
								set({
									around: around.map((it) =>
										it === own ? said(value, loud) : it,
									),
								}),
							)}
					</div>
				);
			})}
			<Choose
				label="BGM"
				value={music?.sound ?? NONE}
				options={[{ value: NONE, label: "なし" }, ...namesOf("music")]}
				onChoose={(sound) => set({ music: sound === NONE ? null : { sound } })}
			/>
			{music &&
				loudness("BGM ", music.loud, (loud) =>
					set({ music: said(music.sound, loud) }),
				)}
		</fieldset>
	);
}
