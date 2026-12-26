import type { Chart, ChartType } from "chart.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { applyMagnet } from "../../src";
import type { OptionalPluginConfiguration } from "../../src";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import { UNIT_TEST_CHART_TYPES } from "./__utils__/constants";
import { setupChartInstance } from "./__utils__/utils";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"applyMagnet",
)
	? describe
	: describe.skip)("applyMagnet", () => {
	for (const chartType of UNIT_TEST_CHART_TYPES) {
		let chartInstance: Chart;

		(isTestsConfigWhitelistItemAllowed(
			"unit",
			"whitelistedTestedChartTypes",
			chartType,
		)
			? describe
			: describe.skip)(`${chartType} chart`, () => {
			beforeEach(() => {
				chartInstance = setupChartInstance(chartType as ChartType, {
					plugins: { dragData: {} },
				});
			});

			it("should return the original data point if magnet is not configured", () => {
				const result = applyMagnet(chartInstance, 0, 1);
				expect(result).toBe(chartInstance.data.datasets[0].data[1]);
			});

			it("should update the data point using the magnet function", () => {
				const magnetFunction = vi.fn().mockReturnValue(99.234);
				(chartInstance.config.options!.plugins!
					.dragData as OptionalPluginConfiguration<typeof chartType>)!.magnet =
					{
						to: magnetFunction,
					};

				const chartUpdateSpy = vi.spyOn(chartInstance, "update");

				// since applyMagnet mutates the data point, we need to store the original value
				const dataPointBeforeMutation = chartInstance.data.datasets[0].data[1];

				const result = applyMagnet(chartInstance, 0, 1);
				expect(magnetFunction).toHaveBeenCalledExactlyOnceWith(
					dataPointBeforeMutation,
				);

				expect(result).toBe(99.234);
				// the snapped value is written back into the dataset & the chart is re-rendered
				expect(chartInstance.data.datasets[0].data[1]).toBe(99.234);
				expect(chartUpdateSpy).toHaveBeenCalledExactlyOnceWith("none");
			});

			// BUG: a magnet without a `to` function (possible in plain JS) makes applyMagnet return null,
			// so onDragEnd receives null instead of the dragged value
			it.fails(
				"should return the unchanged data point if magnet has no `to` function",
				() => {
					(chartInstance.config.options!.plugins!
						.dragData as OptionalPluginConfiguration<
						typeof chartType
					>)!.magnet = {} as any;

					const result = applyMagnet(chartInstance, 0, 1);

					expect(result).toBe(chartInstance.data.datasets[0].data[1]);
				},
			);
		});
	}
});
