import type { KnipConfig } from "knip";

const config: KnipConfig = {
	project: ["src/**/*.ts", "scripts/**/*.mts", "demos/**/*.ts"],
	ignoreDependencies: [
		"@commitlint/config-conventional", // false positive
		"@commitlint/types", // false positive
		"yaml", // false positive
	],
};

export default config;
