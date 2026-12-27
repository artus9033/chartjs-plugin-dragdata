import type { Chart, ChartConfiguration, ChartType, Point } from "chart.js";
import _ from "lodash";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	type AxisDraggingConfiguration,
	type DragDataEvent,
	calcCartesian,
	dragStartCallback,
} from "../../../src";
import { genericChartData } from "../../__data__/chart";
import type { Point2DObject } from "../../__utils__/testTypes";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";
import type { TestEventType } from "../__fixtures__/mockedEventUtils";
import {
	getEventX,
	getEventY,
	setEventX,
	setEventY,
} from "../__fixtures__/mockedEventUtils";
import type { SetupChartInstanceOptions } from "../__utils__/utils";
import {
	DEFAULT_TEST_CHART_INSTANCE_HEIGHT,
	DEFAULT_TEST_CHART_INSTANCE_WIDTH,
	assertPointsEqual,
	dataPointCompatFromPoint2D,
	dataPointCompatToPoint2D,
	setupChartInstance,
} from "../__utils__/utils";

const xAxisID = "x",
	yAxisID = "y",
	PX_TO_VALUE_X_DIVISOR = 10,
	PX_TO_VALUE_Y_DIVISOR = 20;

const DEFAULT_DRAGGING_CONFIGURATION: AxisDraggingConfiguration = {
	xAxisDraggingDisabled: false,
	yAxisDraggingDisabled: false,
};

const FLOATING_BAR_DATA_POINTS: [number, number][] = [
		[5, 12],
		[0, 19],
		[1, 3],
		[3, 5],
	],
	TEST_SCENARIOS = [
		// line scenario with data of shape number[]
		{
			chartType: "line",
			description: "data of shape number[]",
		},
		// line scenario with data of shape Point2DObject[]
		{
			chartType: "line",
			chartSetupOptions: {
				chartData: {
					...genericChartData,
					datasets: genericChartData.datasets.map((dataset) => ({
						...dataset,
						data: dataset.data.map((v) => ({
							x: 0.5 * v,
							y: v,
						})),
					})) as any,
				},
			},
			description: "data of shape Point2DObject[]",
		},
		// bar scenario with data of shape number[]
		{
			chartType: "bar",
			description: "data of shape number[]",
		},
		// floating bar scenario (data of shape [number, number][])
		{
			chartType: "bar",
			chartSetupOptions: {
				chartData: {
					labels: ["Red", "Blue", "Yellow", "Green"],
					datasets: [
						{
							label: "test bar data",
							data: FLOATING_BAR_DATA_POINTS,
							fill: true,
							tension: 0.4,
							borderWidth: 1,
							pointHitRadius: 25,
						},
					],
				},
			},
			isFloatingBar: true,
		},
	] as {
		chartType: ChartType;
		chartSetupOptions?: SetupChartInstanceOptions<ChartType>;
		isFloatingBar?: boolean;
		description?: string;
	}[];

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"calcCartesian",
)
	? describe
	: describe.skip)("calcCartesian", () => {
	for (const {
		chartType,
		chartSetupOptions,
		isFloatingBar = false,
		description,
	} of TEST_SCENARIOS) {
		for (const eventType of ["MouseEvent", "TouchEvent"] as TestEventType[]) {
			describe(`${isFloatingBar ? "floating " : ""}${chartType} chart${description ? `, ${description}` : ""} with ${eventType}`, () => {
				let chartInstance: Chart;
				let testDataPoint: Point2DObject;
				let event: DragDataEvent;

				beforeEach(() => {
					// mock required chart methods for unit tests to work
					chartInstance = setupChartInstance(
						chartType,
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
						_.cloneDeep(chartSetupOptions), // so that the options are not mutated in-between tests
					);

					chartInstance.getElementsAtEventForMode = () => [
						{
							datasetIndex: 0,
							index: 0,
							element: {
								x: testDataPoint.x,
								y: testDataPoint.y,
								active: true,
								$animations: {},
								options: {},
								tooltipPosition: () => ({
									x: testDataPoint.x,
									y: testDataPoint.y,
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

					const origGetDatasetMeta =
						chartInstance.getDatasetMeta.bind(chartInstance);
					chartInstance.getDatasetMeta = (datasetIndex) => ({
						...origGetDatasetMeta(datasetIndex),
						// mock the IDs for axes
						xAxisID,
						yAxisID,
					});

					// virtual pixel-to-value calculations
					chartInstance.scales[xAxisID] = {
						getValueForPixel: vi.fn((pixel) => pixel / PX_TO_VALUE_X_DIVISOR),
						min: 0,
						max: 100,
					} as any;
					chartInstance.scales[yAxisID] = {
						getValueForPixel: vi.fn((pixel) => pixel / PX_TO_VALUE_Y_DIVISOR),
						min: 0,
						max: 50,
					} as any;

					// default test scenario variables, they may altered by tests
					testDataPoint = { x: 5, y: 10 };

					if (eventType === "MouseEvent") {
						event = {
							clientX: 50,
							clientY: 200,
							type: "click",
						} as any;
					} else {
						event = {
							touches: [{ clientX: 50, clientY: 200 }],
							type: "touchstart",
						} as any;
					}

					// final preparation: initializes all proper variables in the dragdata plugin
					dragStartCallback(event, chartInstance);
				});

				// the cursor is at 57 px -> 5.7 (x), 213 px -> 10.65 (y); the dragged data point is (5, 10),
				// i.e. [5, 10] for a floating bar, whose edge closer to the new value gets dragged
				it.each([
					{
						description: "rounds each direction to its own decimal places",
						round: { x: 0, y: 1 },
						indexAxis: "x",
						expected: { x: 6, y: 10.7 },
						expectedFloatingBar: [5, 10.7],
					},
					{
						description:
							"rounds the horizontal value with `x` for horizontal charts (indexAxis: 'y')",
						round: { x: 0 },
						indexAxis: "y",
						expected: { x: 6, y: 10.65 },
						expectedFloatingBar: [6, 10],
					},
				] as const)(
					"should apply the round option: $description",
					({ round, indexAxis, expected, expectedFloatingBar }) => {
						chartInstance.config.options!.indexAxis = indexAxis;
						(chartInstance.config.options!.plugins!.dragData as any).round =
							round;
						setEventX(event, eventType, 57);
						setEventY(event, eventType, 213);
						// the drag starts here: the end of a floating bar closer to the cursor is the dragged one
						dragStartCallback(event, chartInstance);

						const result = calcCartesian(
							event,
							chartInstance,
							dataPointCompatFromPoint2D(
								testDataPoint,
								(chartInstance.config as ChartConfiguration).type,
							),
							DEFAULT_DRAGGING_CONFIGURATION,
						);

						if (isFloatingBar) {
							// eslint-disable-next-line vitest/no-conditional-expect
							expect(result).toStrictEqual(expectedFloatingBar);
						} else {
							assertPointsEqual({
								expected,
								actual: result as Point,
								indexAxis,
							});
						}
					},
				);

				// test to prevent regression of https://github.com/artus9033/chartjs-plugin-dragdata/issues/96
				it("should not mutate chart data nor the passed in data point", () => {
					// freeze the datasets to ensure they cannot be mutated
					for (const dataset of chartInstance.data.datasets) {
						for (const dataPoint of dataset.data) {
							Object.freeze(dataPoint);
						}
					}

					// freeze the test data point argument to ensure it cannot be mutated
					const frozenDataPoint = Object.freeze(
						dataPointCompatFromPoint2D(
							testDataPoint,
							(chartInstance.config as ChartConfiguration).type,
						),
					);

					function calcCartesianWrapper() {
						calcCartesian(
							event,
							chartInstance,
							frozenDataPoint as [number, number],
							{
								xAxisDraggingDisabled: false,
								yAxisDraggingDisabled: false,
							},
						);
					}

					expect(calcCartesianWrapper).not.toThrow();
				});

				it("should calculate position properly upon interaction", () => {
					// slightly different scenario for floating bar chart: to simulate dragging the vertical bar by the top edge
					if (isFloatingBar) {
						// simulate that the new value is higher
						testDataPoint.y = FLOATING_BAR_DATA_POINTS[0][1] * 1.4;
						// simulate the mouse event happening somewhere above the current top edge
						setEventY(
							event,
							eventType,
							FLOATING_BAR_DATA_POINTS[0][1] * PX_TO_VALUE_Y_DIVISOR * 1.4,
						);
					}

					const result = calcCartesian(
						event,
						chartInstance,
						dataPointCompatFromPoint2D(
							testDataPoint,
							(chartInstance.config as ChartConfiguration).type,
						),
						DEFAULT_DRAGGING_CONFIGURATION,
					);

					expect(
						chartInstance.scales[xAxisID].getValueForPixel,
					).toHaveBeenCalledWith(getEventX(event, eventType));

					if (isFloatingBar) {
						// floating bar scenario behaves differently: only the edge of the bar that
						// is closer to the drag point is moved; here we drag the top edge

						// eslint-disable-next-line vitest/no-conditional-expect
						expect(result).toStrictEqual([
							FLOATING_BAR_DATA_POINTS[0][0], // this edge should not be moved
							getEventY(event, eventType) / PX_TO_VALUE_Y_DIVISOR, // this edge should be moved
						]);
					} else {
						assertPointsEqual({
							actual: result as Point,
							expected: {
								x: getEventX(event, eventType) / PX_TO_VALUE_X_DIVISOR,
								y: getEventY(event, eventType) / PX_TO_VALUE_Y_DIVISOR,
							},
							indexAxis: chartInstance.config.options!.indexAxis!,
						});
					}
				});

				// a vertical bar only moves on the y-axis and calcCartesian always returns the y-axis
				// value for a vertical bar, thus this test is inapplicable to these cases
				(chartType === "bar" ? it.skip : it)(
					"should clamp x-axis to x-scale bounds",
					() => {
						// above max
						setEventX(
							event,
							eventType,
							DEFAULT_TEST_CHART_INSTANCE_WIDTH + 600,
						);

						const resultMax = calcCartesian(
							event,
							chartInstance,
							dataPointCompatFromPoint2D(
								testDataPoint,
								(chartInstance.config as ChartConfiguration).type,
							),
							{
								xAxisDraggingDisabled: false,
								yAxisDraggingDisabled: false,
							},
						);

						// the below would be a false-positive by eslint, as the block is actually in it or it.skip
						// eslint-disable-next-line vitest/no-standalone-expect
						expect(dataPointCompatToPoint2D(resultMax).x).toStrictEqual(
							chartType === "bar"
								? testDataPoint.x
								: chartInstance.scales[xAxisID].max,
						);

						// below min
						setEventX(event, eventType, -600);
						const resultMin = calcCartesian(
							event,
							chartInstance,
							dataPointCompatFromPoint2D(
								testDataPoint,
								(chartInstance.config as ChartConfiguration).type,
							),
							{
								xAxisDraggingDisabled: false,
								yAxisDraggingDisabled: false,
							},
						);

						// the below would be a false-positive by eslint, as the block is actually in it or it.skip
						// eslint-disable-next-line vitest/no-standalone-expect
						expect(dataPointCompatToPoint2D(resultMin).x).toStrictEqual(
							// a vertical floating bar only moves on the y-axis, thus in this case, the x-axis value should remain unchanged
							chartType === "bar"
								? testDataPoint.x
								: chartInstance.scales[xAxisID].min,
						);
					},
				);

				it("should clamp y-axis to y-scale bounds", () => {
					// above max
					setEventY(event, eventType, DEFAULT_TEST_CHART_INSTANCE_HEIGHT + 600);

					const resultMax = calcCartesian(
						event,
						chartInstance,
						dataPointCompatFromPoint2D(
							testDataPoint,
							(chartInstance.config as ChartConfiguration).type,
						),
						DEFAULT_DRAGGING_CONFIGURATION,
					);

					expect(dataPointCompatToPoint2D(resultMax).y).toStrictEqual(
						chartInstance.scales[yAxisID].max,
					);

					// below min
					setEventY(event, eventType, -600);
					const resultMin = calcCartesian(
						event,
						chartInstance,
						dataPointCompatFromPoint2D(
							testDataPoint,
							(chartInstance.config as ChartConfiguration).type,
						),
						DEFAULT_DRAGGING_CONFIGURATION,
					);

					// in case of the floating bar, the end dragged since the drag start (the top one, which
					// dataPointCompatToPoint2D maps to y) is still the dragged one, even below the other end
					expect(dataPointCompatToPoint2D(resultMin).y).toStrictEqual(
						chartInstance.scales[yAxisID].min,
					);
				});

				// below it block is a false-positive for eslint, as it uses assertPointsEqual, which in fact asserts with expect()
				// eslint-disable-next-line vitest/expect-expect
				it("should not drag x-axis if x-axis dragging is disabled", () => {
					// move the cursor on both axes away from the data point, so that an unwanted x change would be detected
					setEventX(
						event,
						eventType,
						(testDataPoint.x + 2) * PX_TO_VALUE_X_DIVISOR,
					);
					setEventY(event, eventType, DEFAULT_TEST_CHART_INSTANCE_WIDTH);

					const result = calcCartesian(
						event,
						chartInstance,
						dataPointCompatFromPoint2D(
							testDataPoint,
							(chartInstance.config as ChartConfiguration).type,
						),
						{
							xAxisDraggingDisabled: true,
							yAxisDraggingDisabled: false,
						},
					);

					assertPointsEqual({
						expected: {
							x: testDataPoint.x, // x should be unchanged
							y: getEventY(event, eventType) / PX_TO_VALUE_Y_DIVISOR, // y should be changed
						},
						actual: result as Point,
						indexAxis: chartInstance.config.options!.indexAxis!,
					});
				});

				// BUG: floating bars ignore yAxisDraggingDisabled - one of the bar's edges always follows the cursor
				(isFloatingBar ? it.fails : it)(
					"should not drag y-axis if y-axis dragging is disabled",
					() => {
						// move the cursor on both axes away from the data point, so that an unwanted y change would be detected
						setEventX(
							event,
							eventType,
							(testDataPoint.x + 2) * PX_TO_VALUE_X_DIVISOR,
						);
						setEventY(
							event,
							eventType,
							(testDataPoint.y + 5) * PX_TO_VALUE_Y_DIVISOR,
						);

						const result = calcCartesian(
							event,
							chartInstance,
							dataPointCompatFromPoint2D(
								testDataPoint,
								(chartInstance.config as ChartConfiguration).type,
							),
							{
								xAxisDraggingDisabled: false,
								yAxisDraggingDisabled: true,
							},
						);

						assertPointsEqual({
							expected: {
								// x should be changed, except for vertical bars, which cannot be dragged along their category axis
								x:
									chartType === "bar"
										? testDataPoint.x
										: getEventX(event, eventType) / PX_TO_VALUE_X_DIVISOR,
								y: testDataPoint.y, // y should be unchanged
							},
							actual: result as Point,
							indexAxis: chartInstance.config.options!.indexAxis!,
						});
					},
				);
			});
		}
	}
});
