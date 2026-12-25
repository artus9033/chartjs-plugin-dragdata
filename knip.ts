import type { KnipConfig } from "knip";

const config: KnipConfig = {
	project: [
		"src/**/*.ts",
		"src/**/*.js",
		"src/**/*.tsx",
		"src/**/*.jsx",
		"scripts/*.ts",
		"scripts/*.js",
		"scripts/**/*.ts",
		"scripts/**/*.js",
	],
	ignoreDependencies: [
		"jest-mock", // false positive
		"@commitlint/config-conventional", // false positive
		"@types/ejs", // false positive
		"@vue/vue3-jest", // false positive
		"chartjs-adapter-date-fns", // false positive
		"chartjs-plugin-datalabels", // false positive
		"date-fns", // false positive
		"ejs", // false positive
		"lint-staged", // false positive
		"ts-node", // false positive
		"yaml", // false positive
	],
	ignore: ["src/util/typings.d.ts"],
};

export default config;
