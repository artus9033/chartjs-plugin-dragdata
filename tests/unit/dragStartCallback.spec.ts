import {
	InteractionMode,
	InteractionOptions,
	PointElement,
	Chart as TChart,
} from "chart.js";

import ChartJSDragDataPlugin, {
	dragStartCallback,
} from "../../dist/test/chartjs-plugin-dragdata-test";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import { maxValueCustomMode, setupChartInstance } from "./__utils__/utils";

const DEFAULT_GET_ELEMENTS_AT_EVENT_MOCK_RETURN_VALUE = [
	{ index: 0, datasetIndex: 0, element: new PointElement({}) },
	{ index: 0, datasetIndex: 1, element: new PointElement({}) },
];

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"dragStartCallback",
)
	? describe
	: describe.skip)("dragStartCallback", () => {
	describe("line chart with object data points using unsupported keys", () => {
		let chartInstance: TChart<"line">;
		const originalData = [
			{ X: 46, Y: 30 },
			{ X: 47, Y: 31 },
		];

		beforeEach(() => {
			chartInstance = setupChartInstance("line", undefined, {
				chartData: {
					labels: ["A", "B"],
					datasets: [{ data: originalData as any }],
				} as any,
			});

			chartInstance.getElementsAtEventForMode = jest.fn(
				() => DEFAULT_GET_ELEMENTS_AT_EVENT_MOCK_RETURN_VALUE,
			);

			Chart.register(ChartJSDragDataPlugin);
		});

		afterEach(() => {
			jest.restoreAllMocks();
			jest.clearAllMocks();
		});

		it("dragStartCallback should not grab a data point whose object shape is unsupported & should warn about it", () => {
			const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

			dragStartCallback({} as any, chartInstance);

			expect(
				ChartJSDragDataPlugin.statesStore.get(chartInstance.id)?.element,
			).toBe(null);
			expect(chartInstance.data.datasets[0].data).toStrictEqual(originalData);
			expect(warnSpy).toHaveBeenCalledTimes(1);
			expect(warnSpy.mock.calls[0][0]).toContain("parsing");

			// the warning should be logged only once
			dragStartCallback({} as any, chartInstance);
			expect(warnSpy).toHaveBeenCalledTimes(1);
		});
	});

	describe("line chart with custom interaction mode", () => {
		let chartInstance: TChart<"line">;
		let interactionMode: InteractionMode;
		let interactionOptions: InteractionOptions;

		beforeEach(() => {
			Chart.Interaction.modes.maxValueCustomMode = maxValueCustomMode;

			chartInstance = setupChartInstance("line", {
				interaction: {
					mode: "maxValueCustomMode" as any,
				},
			});

			// mock getElementsAtEventForMode to always return items at first data index from both datasets
			chartInstance.getElementsAtEventForMode = jest.fn(
				(_e, _mode, _options) =>
					DEFAULT_GET_ELEMENTS_AT_EVENT_MOCK_RETURN_VALUE,
			);

			Chart.register(ChartJSDragDataPlugin);

			interactionMode =
				chartInstance.config.options?.interaction?.mode ?? "nearest";
			interactionOptions = chartInstance.config.options?.interaction ?? {
				intersect: true,
			};
		});

		afterEach(() => {
			jest.restoreAllMocks(); // undo spyOn() calls
			jest.clearAllMocks(); // clear mocks
		});

		it("dragStartCallback should properly call getElementsAtEventForMode & select first returned point", () => {
			const evtMock = {} as any;

			dragStartCallback(evtMock, chartInstance);

			expect(
				chartInstance.getElementsAtEventForMode,
			).toHaveBeenCalledExactlyOnceWith(
				evtMock,
				interactionMode,
				interactionOptions,
				false,
			);

			expect(
				ChartJSDragDataPlugin.statesStore.get(chartInstance.id)?.element,
			).toBe(DEFAULT_GET_ELEMENTS_AT_EVENT_MOCK_RETURN_VALUE[0]);
		});

		it("dragStartCallback should result in selecting null if callback returns false", () => {
			const evtMock = {} as any;

			dragStartCallback(evtMock, chartInstance, (() => false) as any);

			expect(
				chartInstance.getElementsAtEventForMode,
			).toHaveBeenCalledExactlyOnceWith(
				evtMock,
				interactionMode,
				interactionOptions,
				false,
			);
			expect(
				ChartJSDragDataPlugin.statesStore.get(chartInstance.id)?.element,
			).toBe(null);
		});
	});
});
