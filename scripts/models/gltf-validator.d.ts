/** The package has no types of its own. */
declare module "gltf-validator" {
	export function validateBytes(bytes: Uint8Array): Promise<{
		issues: {
			messages: {
				code: string;
				/** 0 an error, 1 a warning, 2 and 3 hints. */
				severity: number;
				pointer?: string;
			}[];
		};
	}>;
}
