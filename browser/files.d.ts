/** The threads of the parts, each to be built into a file of its own name. */
export declare const workers: string[];
/** The answer to a request for `path`: one of the threads, as built into `directory`, or a model or picture. */
export declare function fileAt(
	directory: string,
	path: string,
): { contentType: string; path: string } | undefined;
