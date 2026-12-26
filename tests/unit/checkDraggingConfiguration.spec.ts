import type { Point, Chart as TChart } from "chart.js";
import { beforeEach, describe, expect, it } from "vitest";

import {
	type DraggingConfiguration,
	type PluginConfiguration,
	checkDraggingConfiguration,
	dragStartCallback,
} from "../../src";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";
import { setupChartInstance } from "./__utils__/utils";

/**
 * The default configuration of dragging that should be calculated when
 * no dragging options (or default values) are passed to chart
 */
const VANILLA_DEFAULT_CONFIG: DraggingConfiguration = {
		chartDraggingDisabled: false,
		datasetDraggingDisabled: false,
		xAxisDraggingDisabled: true,
		yAxisDraggingDisabled: false,
		dataPointDraggingDisabled: false,
	},
	/**
	 * The default configuration of dragging that is set up in beforeAll() call
	 */
	TEST_SETUP_DEFAULT_CONFIG: DraggingConfiguration = {
		...VANILLA_DEFAULT_CONFIG,
		xAxisDraggingDisabled: false,
	};

const xAxisID = "x",
	yAxisID = "y";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"checkDraggingConfiguration",
)
	? describe
	: describe.skip)("checkDraggingConfiguration", () => {
	let chartInstance: TChart<"line">;

	beforeEach(() => {
		// mock required chart methods for unit tests to work
		chartInstance = setupChartInstance(
			"line",
			{
				plugins: {
					dragData: {
						round: 2,
						dragX: true,
						dragY: true,
					},
				},
				indexAxis: "x",
			},
			{
				chartData: {
					datasets: [
						{
							data: [
								{ x: 10, y: 20 },
								{ x: 20, y: 30 },
								{ x: 30, y: 40 },
								{ x: 40, y: 50 },
								{ x: 50, y: 60 },
							],
						},
						{
							data: [
								{ x: 15, y: 25 },
								{ x: 25, y: 35 },
								{ x: 35, y: 45 },
								{ x: 45, y: 55 },
								{ x: 55, y: 65 },
							],
						},
					],
				},
			},
		);

		const origGetDatasetMeta = chartInstance.getDatasetMeta.bind(chartInstance);
		chartInstance.getDatasetMeta = (datasetIndex) => ({
			...origGetDatasetMeta(datasetIndex),
			// mock the IDs for axes
			xAxisID,
			yAxisID,
		});

		chartInstance.getElementsAtEventForMode = () => [
			{
				datasetIndex: 0,
				index: 0,
				element: {
					x: 10,
					y: 20,
					active: true,
					$animations: {},
					options: {},
					tooltipPosition: () => ({
						x: 10,
						y: 20,
					}),
					getProps() {
						return {};
					},
					hasValue() {
						return true;
					},
				},
			},
		];

		// final preparation: initializes all proper variables in the dragdata plugin
		dragStartCallback(
			{
				clientX: 50,
				clientY: 200,
				type: "click",
			} as any,
			chartInstance,
		);
	});

	it("has valid default dragging configuration", () => {
		// reset the options to the default state (beforeAll activates dragging on both axes via plugin options)
		chartInstance.options.plugins!.dragData = undefined;

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			VANILLA_DEFAULT_CONFIG,
		);
	});

	it("disables all drag interactions when chart-level dragging is disabled", () => {
		chartInstance.config.options!.plugins!.dragData = false;

		const allDisabled = {
			chartDraggingDisabled: true,
			datasetDraggingDisabled: true,
			xAxisDraggingDisabled: true,
			yAxisDraggingDisabled: true,
			dataPointDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			allDisabled,
		);
		expect(checkDraggingConfiguration(chartInstance, 0, 4)).toEqual(
			allDisabled,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 0)).toEqual(
			allDisabled,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 4)).toEqual(
			allDisabled,
		);
	});

	it("disables dataset-level-and-below drag interactions when dataset dragging is disabled", () => {
		chartInstance.data.datasets[0].dragData = false;

		const datasetDisabledConfig = {
			chartDraggingDisabled: false,
			datasetDraggingDisabled: true,
			xAxisDraggingDisabled: true,
			yAxisDraggingDisabled: true,
			dataPointDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			datasetDisabledConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 0, 3)).toEqual(
			datasetDisabledConfig,
		);

		// the change for dataset 0 should not affect dataset 1
		expect(checkDraggingConfiguration(chartInstance, 1, 0)).toEqual(
			TEST_SETUP_DEFAULT_CONFIG,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			TEST_SETUP_DEFAULT_CONFIG,
		);
	});

	it("disables only x-axis dragging when per-axis option for x-axis is disabled", () => {
		chartInstance.config.options!.scales![xAxisID]!.dragData = false;

		const expectedConfig = {
			...TEST_SETUP_DEFAULT_CONFIG,
			xAxisDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			expectedConfig,
		);
	});

	it("enables x-axis dragging via the per-axis option even when dragX is not set in plugin options", () => {
		(chartInstance.options.plugins!.dragData as PluginConfiguration).dragX =
			undefined as any;
		chartInstance.config.options!.scales![xAxisID]!.dragData = true;

		const expectedConfig = {
			...TEST_SETUP_DEFAULT_CONFIG,
			xAxisDraggingDisabled: false,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			expectedConfig,
		);
	});

	it("disables only y-axis dragging when per-axis option for y-axis is disabled when x-axis dragging is disabled by default", () => {
		chartInstance.config.options!.scales![yAxisID]!.dragData = false;

		const expectedConfig = {
			...TEST_SETUP_DEFAULT_CONFIG,
			yAxisDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			expectedConfig,
		);
	});

	it("disables only y-axis dragging when per-axis option for y-axis is disabled when x-axis dragging is enabled", () => {
		// enable dragging the x-axis in scale's options
		chartInstance.config.options!.scales![xAxisID]!.dragData = true;

		// disable dragging the y-axis in scale's options
		chartInstance.config.options!.scales![yAxisID]!.dragData = false;

		const expectedConfig = {
			...TEST_SETUP_DEFAULT_CONFIG,
			xAxisDraggingDisabled: false,
			yAxisDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			expectedConfig,
		);
	});

	it("disables only y-axis dragging when dragY is false in plugin options", () => {
		(chartInstance.options.plugins!.dragData as PluginConfiguration).dragY =
			false;

		const expectedConfig = {
			...TEST_SETUP_DEFAULT_CONFIG,
			yAxisDraggingDisabled: true,
		};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 3)).toEqual(
			expectedConfig,
		);
	});

	it("produces proper config for all axes enabled & per-data-point dragging disabled just for one point", () => {
		// enable dragging on all axes in plugin options
		(chartInstance.options!.plugins!.dragData as PluginConfiguration)!.dragX =
			true;

		// disable dragging for the first point in the first dataset
		(chartInstance.data.datasets[0].data[0] as Point)!.dragData = false;

		const expectedConfigBase = {
				chartDraggingDisabled: false,
				datasetDraggingDisabled: false,
				xAxisDraggingDisabled: false,
				yAxisDraggingDisabled: false,
			},
			expectedConfigForThePoint = {
				...expectedConfigBase,
				dataPointDraggingDisabled: true,
			},
			expectedConfigOtherPoints = {
				...expectedConfigBase,
				dataPointDraggingDisabled: false,
			};

		expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
			expectedConfigForThePoint,
		);
		expect(checkDraggingConfiguration(chartInstance, 0, 1)).toEqual(
			expectedConfigOtherPoints,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 0)).toEqual(
			expectedConfigOtherPoints,
		);
		expect(checkDraggingConfiguration(chartInstance, 1, 1)).toEqual(
			expectedConfigOtherPoints,
		);
	});

	describe("per-dataset & per-data-point dragX / dragY overrides", () => {
		it("disables x-axis dragging only for the dataset overriding dragX with false", () => {
			chartInstance.data.datasets[0].dragData = { dragX: false };

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				xAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 0, 4)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				xAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 1, 0)).toEqual(
				TEST_SETUP_DEFAULT_CONFIG,
			);
		});

		it("enables x-axis dragging for a dataset overriding dragX with true when the chart-level default is off", () => {
			chartInstance.options.plugins!.dragData = undefined;
			chartInstance.data.datasets[1].dragData = { dragX: true };

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
				VANILLA_DEFAULT_CONFIG,
			);
			expect(checkDraggingConfiguration(chartInstance, 1, 0)).toEqual({
				...VANILLA_DEFAULT_CONFIG,
				xAxisDraggingDisabled: false,
			});
		});

		it("disables y-axis dragging only for the dataset overriding dragY with false", () => {
			chartInstance.data.datasets[0].dragData = { dragY: false };

			expect(checkDraggingConfiguration(chartInstance, 0, 2)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				yAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 1, 2)).toEqual(
				TEST_SETUP_DEFAULT_CONFIG,
			);
		});

		it("does not enable an axis disabled in the scale's options even if a dataset overrides it with true", () => {
			chartInstance.config.options!.scales![xAxisID]!.dragData = false;
			chartInstance.data.datasets[0].dragData = { dragX: true };

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				xAxisDraggingDisabled: true,
			});
		});

		it("treats an empty object like the default configuration", () => {
			chartInstance.data.datasets[0].dragData = {};

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual(
				TEST_SETUP_DEFAULT_CONFIG,
			);
		});

		it("applies a per-data-point override to that data point only", () => {
			(chartInstance.data.datasets[0].data[0] as Point).dragData = {
				dragX: false,
			};
			(chartInstance.data.datasets[0].data[4] as Point).dragData = {
				dragY: false,
			};

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				xAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 0, 4)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				yAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 0, 1)).toEqual(
				TEST_SETUP_DEFAULT_CONFIG,
			);
		});

		it("lets a per-data-point override take precedence over the dataset override", () => {
			chartInstance.data.datasets[0].dragData = { dragX: false };
			(chartInstance.data.datasets[0].data[1] as Point).dragData = {
				dragX: true,
			};

			expect(checkDraggingConfiguration(chartInstance, 0, 0)).toEqual({
				...TEST_SETUP_DEFAULT_CONFIG,
				xAxisDraggingDisabled: true,
			});
			expect(checkDraggingConfiguration(chartInstance, 0, 1)).toEqual(
				TEST_SETUP_DEFAULT_CONFIG,
			);
		});

		it("keeps dataset-level false as a hard disable regardless of per-data-point overrides", () => {
			chartInstance.data.datasets[0].dragData = false;
			(chartInstance.data.datasets[0].data[1] as Point).dragData = {
				dragX: true,
				dragY: true,
			};

			expect(checkDraggingConfiguration(chartInstance, 0, 1)).toEqual({
				chartDraggingDisabled: false,
				datasetDraggingDisabled: true,
				xAxisDraggingDisabled: true,
				yAxisDraggingDisabled: true,
				dataPointDraggingDisabled: true,
			});
		});
	});

	it("produces config with all axes disabled for an inexistent chart object", () => {
		const expectedConfig: DraggingConfiguration = {
			chartDraggingDisabled: true,
			datasetDraggingDisabled: true,
			xAxisDraggingDisabled: true,
			yAxisDraggingDisabled: true,
			dataPointDraggingDisabled: true,
		};

		// create a fake chart-like-object that creation of does not call afterInit
		// thus one that does not exist in the state map
		const unregisteredChartInstance = { id: 98732 } as any;

		expect(checkDraggingConfiguration(unregisteredChartInstance, 0, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(unregisteredChartInstance, 0, 1)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(unregisteredChartInstance, 1, 0)).toEqual(
			expectedConfig,
		);
		expect(checkDraggingConfiguration(unregisteredChartInstance, 1, 1)).toEqual(
			expectedConfig,
		);
	});
});
