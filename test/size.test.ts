import { expect, test } from "bun:test";
import ts from "@typescript/typescript6";
import { join } from "node:path";

/** How long a file, a test and one function may be, in lines. Past that it is to be taken apart, not the limit raised. */
const FILE = 800;
const TEST = 1000;
const FUNCTION = 300;
const root = join(import.meta.dirname, "..");
const isTest = (path: string) =>
	/^test\/|\.(test|spec|fixture)\.ts$/.test(path);

/** The functions of a file that are too long, by the line they begin in. */
function long(path: string, text: string) {
	const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest);
	const found: string[] = [];
	const lineOf = (at: number) => tree.getLineAndCharacterOfPosition(at).line;
	const visit = (node: ts.Node) => {
		if (
			ts.isFunctionDeclaration(node) ||
			ts.isFunctionExpression(node) ||
			ts.isArrowFunction(node)
		) {
			const from = lineOf(node.getStart(tree));
			const lines = lineOf(node.getEnd()) - from + 1;
			if (lines > FUNCTION)
				found.push(`${path}:${from + 1} a function of ${lines} lines`);
		}
		ts.forEachChild(node, visit);
	};
	visit(tree);
	return found;
}

test("no file and no function has grown past its limit", async () => {
	const over: string[] = [];
	let files = 0;
	for await (const path of new Bun.Glob("{src,test,browser}/**/*.ts").scan(
		root,
	)) {
		files++;
		const text = await Bun.file(join(root, path)).text();
		const lines = text.trimEnd().split("\n").length;
		if (lines > (isTest(path) ? TEST : FILE))
			over.push(`${path} has ${lines} lines`);
		// (A shorter file cannot hold too long a function.)
		if (!isTest(path) && lines > FUNCTION) over.push(...long(path, text));
	}
	expect(files).toBeGreaterThan(500);
	expect(over).toEqual([]);
});
