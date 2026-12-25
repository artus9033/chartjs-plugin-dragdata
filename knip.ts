import type { KnipConfig } from "knip";

const config: KnipConfig = {
	project: ["src/**/*.ts", "scripts/**/*.ts"],
	ignoreDependencies: [
		"jest-mock", // false positive
		"@commitlint/config-conventional", // false positive
		"@types/ejs", // false positive
		"@vue/vue3-jest", // false positive
		"chartjs-adapter-date-fns", // false positive
		"chartjs-plugin-datalabels", // false positive
		"date-fns", // false positive
		"ejs", // false positive
		"ts-node", // false positive
		"yaml", // false positive
	],
};

export default config;
