import cspellConfigs from "@cspell/eslint-plugin/configs";
import js from "@eslint/js";
import vitest from "@vitest/eslint-plugin";

import eslintConfigPrettier from "eslint-config-prettier";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";
import pluginPromise from "eslint-plugin-promise";
import restrictedGlobals from "eslint-restricted-globals";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Vitest & Playwright spec files
const TEST_PATTERNS = [
	"**/__tests__/**/*.[jt]s?(x)",
	"**/?(*.)+(spec|test).[tj]s?(x)",
];

const NO_UNUSED_VARS_OPTIONS = {
	argsIgnorePattern: "^_",
	caughtErrorsIgnorePattern: "^_",
};

export default defineConfig([
	{
		ignores: [
			"dist",
			"coverage",
			".github",
			"doc_build",
			"pages/dist-demos",
			"pages/dist-e2e",
			"src/util/typings.d.ts",
		],
	},
	js.configs.recommended,
	pluginPromise.configs["flat/recommended"],
	{
		plugins: {
			"import-x": importX,
		},
		languageOptions: {
			globals: {
				...globals.es2015,
				...globals.node,
				...globals.browser,
			},
		},
		settings: {
			"import-x/resolver-next": [
				createTypeScriptImportResolver({
					project: ["tsconfig.json", "tsconfig.docs.json"],
					noWarnOnMultipleProjects: true,
				}),
			],
		},
		rules: {
			"import-x/no-unresolved": "error",
			"no-restricted-globals": ["error", ...restrictedGlobals],
			"no-restricted-syntax": ["error", "WithStatement"],
			"no-constant-binary-expression": "error",
			"promise/prefer-await-to-then": "warn",
			"require-await": "error",
		},
	},
	{
		files: ["**/*.ts", "**/*.mts", "**/*.tsx"],
		extends: [tseslint.configs.base],
		languageOptions: {
			parserOptions: {
				project: ["./tsconfig.eslint.json", "./tsconfig.docs.json"],
			},
		},
		rules: {
			// type-only imports must be elided when transpiling, so that e.g. unit tests importing types from E2E fixtures don't load Playwright
			"@typescript-eslint/consistent-type-imports": [
				"error",
				// `typeof import("...")` annotations never emit a runtime import
				{ disallowTypeAnnotations: false },
			],
			"@typescript-eslint/no-import-type-side-effects": "error",
			"@typescript-eslint/no-floating-promises": "error",
			"@typescript-eslint/no-unused-vars": ["error", NO_UNUSED_VARS_OPTIONS],
			"@typescript-eslint/prefer-optional-chain": "error",
			"no-dupe-class-members": "off",
			"no-undef": "off",
			"no-unused-vars": "off",
		},
	},
	{
		files: ["**/*.js", "**/*.jsx", "**/*.mjs"],
		rules: {
			"no-unused-vars": ["error", NO_UNUSED_VARS_OPTIONS],
		},
	},
	{
		files: TEST_PATTERNS,
		extends: [vitest.configs.recommended],
		rules: {
			"vitest/no-alias-methods": "error",
			"vitest/no-done-callback": "error",
			"vitest/no-test-prefixes": "error",
		},
	},
	cspellConfigs.recommended,
	{
		rules: {
			"@cspell/spellchecker": [
				"warn",
				{
					cspell: {
						import: ["cspell.json"],
					},
				},
			],
		},
	},
	eslintConfigPrettier,
	eslintPluginPrettierRecommended,
	{
		rules: {
			"import-x/order": "off", // handled by prettier & @trivago/prettier-plugin-sort-imports
			"prettier/prettier": ["error"],
			"import-x/no-extraneous-dependencies": [
				"error",
				{
					devDependencies: [
						"src/**/*.ts", // everything but chart.js is bundled into dist
						"**/tests/**/*.ts",
						"**/tests/**/*.js",
						"**/*.spec.js",
						"**/*.spec.jsx",
						"**/*.spec.ts",
						"**/*.spec.tsx",
						"*.config.js",
						"*.config.mjs",
						"*.config.mts",
						"*.config.ts",
						"docs/**/*.tsx",
						"pages/**/*.ts",
						"pages/**/*.js",
						"scripts/**/*.mts",
					],
				},
			],
		},
	},
	{
		// demos are written like application code, which imports the plugin by its package name
		files: ["demos/**/*.ts"],
		rules: {
			"import-x/no-extraneous-dependencies": "off",
		},
	},
]);
