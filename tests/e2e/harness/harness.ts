/**
 * The script of the page that the E2E tests run in: it creates the chart of a demo for a test.
 * It is bundled with the plugin's sources instrumented for coverage (see rollup.config.js).
 */
import { demos } from "../../../demos";
import { test } from "./chart";

window.setupChart = async (options) => {
	const demo = demos.find(({ id }) => id === options.demo)!;
	const { default: createChart } = await demo.load();

	test.options = options;
	const chart = createChart(document.querySelector("canvas")!);
	const initialData = structuredClone(chart.data);

	window.testedChart = chart;
	window.resetData = () => {
		chart.data = structuredClone(initialData);
		chart.update("none");
	};
};
