const fs = require("fs");
const path = require("path");

const resolve = require("@rollup/plugin-node-resolve");
const terser = require("@rollup/plugin-terser");
const typescript = require("@rollup/plugin-typescript");
const { createInstrumenter } = require("istanbul-lib-instrument");

const pkg = require("./package.json");

const banner = `/*!
 * ${pkg.name} v${pkg.version}
 * ${pkg.repository.url}
 * (c) 2018-${new Date().getFullYear()} ${pkg.name} contributors
 * Released under the ${pkg.license} license
 *
 * The drag gesture handling implementation is based on d3-drag (https://github.com/d3/d3-drag),
 * licensed under the ISC license:
 *
 * Copyright 2010-2021 Mike Bostock
 *
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 * OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 * THIS SOFTWARE.
 */`;

/**
 * Instruments the plugin's sources for coverage (rollup-plugin-istanbul does not support rollup 5)
 * @returns {import('rollup').Plugin} the rollup plugin
 */
function istanbul() {
	return {
		name: "istanbul",
		transform(code, id) {
			// only the plugin's sources, e.g. no bundled dependencies
			if (!id.startsWith(path.resolve("src") + path.sep)) return;

			const instrumenter = createInstrumenter({
				esModules: true,
				compact: true,
				produceSourceMap: true,
				autoWrap: true,
				preserveComments: true,
			});

			const inputSourceMap = this.getCombinedSourcemap();
			// the TypeScript plugin emits a path relative to its outDir, see https://github.com/rollup/plugins/issues/1779
			inputSourceMap.sources = [id];

			return {
				code: instrumenter.instrumentSync(code, id, inputSourceMap),
				map: instrumenter.lastSourceMap(),
			};
		},
	};
}

/**
 * Emits a `.d.mts` twin of every declaration file, for `import`: the `.d.ts` files are CommonJS to TypeScript
 * (as the package has no `"type": "module"`), and those may not import the ES module typings of Chart.js 4
 * @returns {import('rollup').Plugin} the rollup plugin
 */
function esmTypings() {
	return {
		name: "esm-typings",
		generateBundle(_options, bundle) {
			for (const [fileName, { source }] of Object.entries(bundle)) {
				if (!fileName.endsWith(".d.ts")) continue;

				this.emitFile({
					type: "asset",
					fileName: fileName.replace(/\.d\.ts$/, ".d.mts"),
					// ES modules import files, with their extension: "./types" becomes "./types/index.mjs"
					source: source.replace(
						/(from "|import\(")(\.[^"]*)"/g,
						(_match, prefix, specifier) => {
							const target = path.posix.join(
								path.posix.dirname(fileName),
								specifier,
							);

							return `${prefix}${specifier}${`${target}.d.ts` in bundle ? "" : "/index"}.mjs"`;
						},
					),
				});
			}
		},
	};
}

/**
 * Create a rollup configuration for a given file
 * @param {string} options.file the input file
 * @param {import("rollup").ModuleFormat} options.format the format of the output module
 * @param {boolean} options.terse whether to run terser plugin
 * @returns {import('rollup').RollupOptions} the built options
 */
function bundleDragDataPlugin({ file, format, terse }) {
	// the global of the script-tag bundle is the plugin itself, to be passed to Chart.register();
	// the CommonJS and ES module bundles export the plugin and the utilities, as declared by the index typings
	const isUMD = format === "umd";

	/** @type {import('rollup').RollupOptions} */
	const customOptions = {
		input: isUMD ? "src/plugin.ts" : "src/index.ts",
		external: ["chart.js", "chart.js/helpers"],
		output: {
			exports: isUMD ? "default" : "named",
			banner,
			name: "ChartJSDragDataPlugin",
			file,
			format,
			globals: {
				"chart.js": "Chart",
				"chart.js/helpers": "Chart.helpers",
			},
		},
		plugins: [
			terse ? terser() : undefined,
			typescript({
				tsconfig: "./tsconfig.build.json",
				compilerOptions: {
					outDir: path.dirname(file),
					// TS 6 defaults rootDir to the tsconfig's directory, which would emit typings to <outDir>/src
					rootDir: "src",
				},
			}),
			format === "es" ? esmTypings() : undefined,
		],
	};

	return customOptions;
}

/**
 * The page that the E2E tests run in (see tests/e2e/harness): the demos, bundled with the plugin's sources
 * @type {import('rollup').RollupOptions}
 */
const e2eHarness = {
	input: "tests/e2e/harness/harness.ts",
	output: {
		file: "dist/test/e2e-harness.js",
		// a classic script, as a page opened from a file cannot load modules
		format: "iife",
		inlineDynamicImports: true,
	},
	plugins: [
		{
			name: "harness-aliases",
			resolveId: (source) =>
				({
					"chartjs-plugin-dragdata": path.resolve("src/index.ts"),
					"chart.js/auto": path.resolve("tests/e2e/harness/chart.ts"),
				})[source],
		},
		resolve({ browser: true }),
		...(process.env.DISABLE_ISTANBUL_COVERAGE_AT_BUILD === "true"
			? []
			: [istanbul()]),
		// the plugin's sources are compiled like its bundles, so that the E2E tests run what is published
		typescript({
			tsconfig: "./tsconfig.build.json",
			include: ["src/**/*.ts"],
			// by default, the patterns above would be resolved against rootDir
			filterRoot: process.cwd(),
			compilerOptions: {
				outDir: "dist/test",
				rootDir: "src",
				declaration: false,
			},
		}),
		typescript({
			tsconfig: "./tests/e2e/harness/tsconfig.json",
			exclude: ["src/**/*.ts"],
			compilerOptions: { outDir: "dist/test" },
		}),
		{
			name: "harness-page",
			generateBundle() {
				this.emitFile({
					type: "asset",
					fileName: "e2e-harness.html",
					source: fs.readFileSync("tests/e2e/harness/index.html"),
				});
			},
		},
	],
};

/** @type {import('rollup').RollupOptions[]} */
const config = [
	bundleDragDataPlugin({
		file: pkg.main,
		format: "cjs",
		terse: false,
	}),

	bundleDragDataPlugin({
		file: pkg.unpkg,
		format: "umd",
		terse: true,
	}),

	bundleDragDataPlugin({
		file: pkg.module,
		format: "es",
		terse: true,
	}),

	e2eHarness,
];

module.exports = config;
