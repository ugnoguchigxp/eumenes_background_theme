import { useEffect, useState } from "react";
import { partsOf } from "@shared/play";
import { Tabs } from "../components/ui/tabs";
import { Ask } from "../domains/editor/ask";
import { Bar, Leaving, Told } from "../domains/editor/bar";
import { Cards } from "../domains/editor/cards";
import { Cast } from "../domains/editor/cast";
import {
	EditorProvider,
	useEditing,
	usePlaying,
	type Editor,
} from "../domains/editor/context";
import { useFocusFollows } from "../domains/editor/focus";
import { Scenes } from "../domains/editor/scenes";
import { Stage } from "../domains/stage/stage";
import { Transport } from "../domains/stage/transport";

export function EditorView({ editor }: { editor: Editor }) {
	return (
		<EditorProvider editor={editor}>
			<Desk />
		</EditorProvider>
	);
}

function Desk() {
	const { judged, doing, selected, names } = useEditing();
	useFocusFollows(names);
	const { scenes } = judged.work;
	const [asked, open] = useState<string>();
	// (The scene that was open may have gone.)
	const scene = scenes.find(({ id }) => id === asked) ?? scenes[0];
	// While it plays, the cards are those of the scene that is seen.
	const seen = usePlaying(({ playing, scene }) =>
		playing ? scene : undefined,
	);
	useEffect(() => {
		if (seen !== undefined) open(seen);
	}, [seen]);
	const locked = doing === "going" || doing === "asking";
	const part =
		selected === undefined
			? undefined
			: [...partsOf(judged.work)].find(({ it }) => it.id === selected);
	return (
		<main className="editor">
			<Bar />
			<Told />
			<Leaving />
			<div className="side" inert={locked}>
				<Scenes open={scene?.id} onOpen={open} />
				<Cast scene={scene} />
			</div>
			<section className="middle" aria-label="試写">
				<Stage />
				<Transport />
			</section>
			<section className="side" aria-label="脚本">
				<Tabs
					label="脚本と AI"
					items={[
						{
							id: "script",
							label: "脚本",
							panel: (
								<div inert={locked}>
									{scene ? (
										<Cards key={scene.id} scene={scene} />
									) : (
										<p className="hint script">
											場面を足すと、ここに脚本を書けます。
										</p>
									)}
								</div>
							),
						},
						{
							id: "ask",
							label: part ? "AI に頼む（選択中）" : "AI に頼む",
							panel: <Ask />,
						},
					]}
				/>
			</section>
		</main>
	);
}
