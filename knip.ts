import type { KnipConfig } from "knip";

const config: KnipConfig = {
	project: ["src/**/*.ts", "scripts/**/*.mts"],
	ignoreDependencies: [
		"@commitlint/config-conventional", // false positive
		"@commitlint/types", // false positive
		"@types/ejs", // false positive
		"chartjs-adapter-date-fns", // false positive
		"chartjs-plugin-datalabels", // false positive
		"date-fns", // false positive
		"ejs", // false positive
		"yaml", // false positive
	],
};

export default config;
