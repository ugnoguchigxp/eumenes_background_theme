/** All that is wrong with the work, from where one gets to what it is about. */
import { deeds, namesIn, partsOf, wrong } from "@shared/play";
import { Dialog } from "../../components/ui/dialog";
import { useEditing } from "./context";

export function Mending({
	open,
	onClose,
	onGo,
}: {
	open: boolean;
	onClose: () => void;
	/** To a part of the work, by its id. */
	onGo: (id: string) => void;
}) {
	const { judged } = useEditing();
	const { work, faults } = judged;
	const nameOf = namesIn(work);
	const parts = new Map([...partsOf(work)].map((part) => [part.it.id, part]));
	/** What people call it, and where it is. */
	const calledOf = (id: string) => {
		const part = parts.get(id);
		if (part?.kind !== "scene" && part?.kind !== "event") return nameOf(id);
		const scene = part.kind === "scene" ? part.it : part.scene;
		const title = `${work.scenes.indexOf(scene) + 1}. ${scene.title || "（題がありません）"}`;
		return part.kind === "scene" ? title : `${title}：${deeds[part.it.do]}`;
	};
	return (
		<Dialog open={open} onClose={onClose} title="直す所" presentation="drawer">
			<ul className="mending">
				{(open ? faults : []).map((fault, i) => (
					<li key={`${i} ${fault.why}`}>
						<button
							type="button"
							onClick={() => {
								onClose();
								onGo(fault.of!);
							}}
						>
							<strong>{calledOf(fault.of!)}</strong>
							{wrong(fault, nameOf)}
						</button>
					</li>
				))}
			</ul>
		</Dialog>
	);
}
