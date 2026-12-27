const path = require("path");

const commonjs = require("@rollup/plugin-commonjs");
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
 */`;

/**
 * Instruments the plugin's sources for coverage (rollup-plugin-istanbul does not support rollup 5)
 * @returns {import('rollup').Plugin} the rollup plugin
 */
function istanbul() {
	return {
		name: "istanbul",
		transform(code, id) {
			// skip virtual modules & bundled dependencies
			if (id.includes("\0") || id.includes("node_modules")) return;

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
 * Create a rollup configuration for a given file
 * @param {string} options.file the input file
 * @param {import("rollup").ModuleFormat} options.format the format of the output module
 * @param {boolean} options.terse whether to run terser plugin
 * @param {boolean} options.bTestBuild whether to run istanbul plugin (if true) for coverage or to strip testing exports (if false)
 * @returns {import('rollup').RollupOptions} the built options
 */
function bundleDragDataPlugin({ file, format, terse, bTestBuild = false }) {
	/** @type {import('rollup').RollupOptions} */
	const customOptions = {
		input: "src/index.ts",
		external: ["chart.js", "chart.js/helpers"],
		output: {
			exports: "named",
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
			...(format === "umd" ? [commonjs()] : []),
			resolve({
				browser: true,
			}),
			...(bTestBuild
				? process.env.DISABLE_ISTANBUL_COVERAGE_AT_BUILD !== "true"
					? [
							// in a test build, inject istanbul and keep testing exports
							istanbul(),
						]
					: []
				: []),
			terse ? terser() : undefined,
			typescript({
				tsconfig: "./tsconfig.build.json",
				compilerOptions: {
					outDir: path.dirname(file),
					// TS 6 defaults rootDir to the tsconfig's directory, which would emit typings to <outDir>/src
					rootDir: "src",
				},
			}),
		],
	};

	return customOptions;
}

/** @type {import('rollup').RollupOptions[]} */
const config = [
	bundleDragDataPlugin({
		file: pkg.main,
		format: "umd",
		terse: false,
	}),

	bundleDragDataPlugin({
		file: pkg.browser,
		format: "umd",
		terse: true,
	}),

	bundleDragDataPlugin({
		file: pkg.module,
		format: "esm",
		terse: true,
	}),

	// bundle for E2E testing: instrumented with istanbul
	bundleDragDataPlugin({
		file: pkg.main
			.replace(".js", "-test-browser.js")
			.replace("dist/", "dist/test/"),
		format: "umd",
		terse: false,
		bTestBuild: true,
	}),
];

module.exports = config;
