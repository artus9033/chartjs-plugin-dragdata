// @vitest-environment node
import { execFileSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");

/**
 * Runs `script` in a separate Node.js process from the project root (so that the package resolves itself through
 * the `exports` of package.json, like in a consumer project) & returns what it printed as JSON.
 * The bundles in dist/ are loaded, so they have to be built (`pnpm build`).
 */
function runNode(script: string, inputType: "commonjs" | "module") {
	return JSON.parse(
		execFileSync(
			process.execPath,
			[`--input-type=${inputType}`, "-e", script],
			{ cwd: PROJECT_ROOT, encoding: "utf8" },
		),
	);
}

// describes the exports of the package & whether importing it registered the plugin globally
const DESCRIBE_EXPORTS = `JSON.stringify({
	keys: Object.keys(pkg).sort(),
	defaultIsPlugin: pkg.default === pkg.ChartJSDragDataPlugin && pkg.default.id === "dragdata",
	registered: Chart.registry.plugins.get("dragdata") !== undefined,
})`;

const EXPECTED_EXPORTS = {
	keys: [
		"ChartJSDragDataPlugin",
		"applyMagnet",
		"calcCartesian",
		"calcRadialLinear",
		"checkDraggingConfiguration",
		"clipValue",
		"cloneDataPoint",
		"default",
		"dragEndCallback",
		"dragStartCallback",
		"roundValue",
		"updateData",
	],
	defaultIsPlugin: true,
	registered: false,
};

describe("package entry points", () => {
	it("exports the plugin (as default & named export) & the utilities to CommonJS consumers, without registering it", () => {
		expect(
			runNode(
				`const pkg = require("chartjs-plugin-dragdata");
				const { Chart } = require("chart.js");
				console.log(${DESCRIBE_EXPORTS});`,
				"commonjs",
			),
		).toEqual(EXPECTED_EXPORTS);
	});

	it("exports the plugin (as default & named export) & the utilities to ESM consumers, without registering it", () => {
		expect(
			runNode(
				`import * as pkg from "chartjs-plugin-dragdata";
				import { Chart } from "chart.js";
				console.log(${DESCRIBE_EXPORTS});`,
				"module",
			),
		).toEqual(EXPECTED_EXPORTS);
	});

	it("exposes the plugin itself as the global variable of the script-tag bundle, without registering it", () => {
		expect(
			runNode(
				`const fs = require("fs");
				const vm = require("vm");
				const { Chart } = require("chart.js");
				const browserGlobals = vm.createContext({ Chart });
				vm.runInContext(fs.readFileSync(require("./package.json").unpkg, "utf8"), browserGlobals);
				console.log(JSON.stringify({
					id: browserGlobals.ChartJSDragDataPlugin.id,
					hooks: typeof browserGlobals.ChartJSDragDataPlugin.beforeEvent,
					registered: Chart.registry.plugins.get("dragdata") !== undefined,
				}));`,
				"commonjs",
			),
		).toEqual({ id: "dragdata", hooks: "function", registered: false });
	});
});
