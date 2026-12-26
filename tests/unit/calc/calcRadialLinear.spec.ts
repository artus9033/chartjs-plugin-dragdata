import type { Chart, ChartType } from "chart.js";
import { getRelativePosition } from "chart.js/helpers";
import _ from "lodash";
import { type Mock, beforeEach, describe, expect, it, test, vi } from "vitest";

import { type DragDataEvent, calcRadialLinear } from "../../../src";
import { genericChartData } from "../../__data__/chart";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";
import { setupChartInstance } from "../__utils__/utils";

const CHART_CENTER_POS_X = 75;
const CHART_CENTER_POS_Y = 80;

vi.mock("chart.js/helpers", async (importOriginal) => ({
	...(await importOriginal<typeof import("chart.js/helpers")>()),
	getRelativePosition: vi.fn(() => ({
		x: CHART_CENTER_POS_X,
		y: CHART_CENTER_POS_Y,
	})),
}));

const rAxisID = "y";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"calcRadialLinear",
)
	? describe
	: describe.skip)("calcRadialLinear", () => {
	let chartInstance: Chart;
	let mouseEvent: DragDataEvent;

	describe("radar chart", () => {
		beforeEach(() => {
			chartInstance = setupChartInstance("radar" as ChartType, {
				plugins: {
					dragData: {
						round: 4,
					},
				},
				scales: {
					[rAxisID]: {
						max: 100,
						min: 0,
						reverse: false,
					},
				},
			});

			// mock the r axis
			const MOCK_DRAWING_AREA = 2000,
				MOCK_MAX = 100,
				MOCK_MIN = 0;
			chartInstance.scales[rAxisID] = {
				max: MOCK_MAX,
				min: MOCK_MIN,
				// @ts-ignore next line
				drawingArea: MOCK_DRAWING_AREA,
				// @ts-ignore next line
				getPointPositionForValue: vi.fn((index, _value) => {
					let angle = index * ((2 * Math.PI) / genericChartData.labels.length);

					angle = angle % (2 * Math.PI);

					if (angle < 0) {
						angle += 2 * Math.PI;
					}

					return {
						angle,
					};
				}),
				getValueForDistanceFromCenter: vi.fn((d) => {
					let v: number;
					let scalingFactor = MOCK_DRAWING_AREA / (MOCK_MAX - MOCK_MIN);
					if (chartInstance.scales[rAxisID].options.reverse) {
						v = MOCK_MAX - d / scalingFactor;
					} else {
						v = MOCK_MIN + d / scalingFactor;
					}

					return v;
				}),
				options: { reverse: false } as any,
				xCenter: CHART_CENTER_POS_X,
				yCenter: CHART_CENTER_POS_Y,
			};

			// if the mocked chart.js/helpers defaultGetRelativePositionMock export was overridden, reset it to the default mock
			(getRelativePosition as Mock).mockImplementation(
				vi.fn(() => ({
					x: CHART_CENTER_POS_X,
					y: CHART_CENTER_POS_Y,
				})),
			);

			mouseEvent = {
				clientX: 50,
				clientY: 200,
				type: "click",
			} as any;
		});

		test.each(_.range(genericChartData.labels.length))(
			"should calculate 0 for data point %i when drag event occurs in the center of the chart",
			(curIndex) => {
				const value = calcRadialLinear(
					mouseEvent,
					chartInstance,
					curIndex,
					rAxisID,
				);

				expect(value).toEqual(0);
			},
		);

		it("should round with the `r` key when the round option is an object", () => {
			(chartInstance.config.options!.plugins!.dragData as any).round = {
				r: 1,
			};

			// data point 0 (east): 123.4 px from the center -> 6.17 units (20 px per unit) -> rounded to 6.2
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X + 123.4,
				y: CHART_CENTER_POS_Y,
			}));

			expect(calcRadialLinear(mouseEvent, chartInstance, 0, rAxisID)).toBe(6.2);

			// without the r key, no rounding is applied on the radial axis
			(chartInstance.config.options!.plugins!.dragData as any).round = {
				x: 1,
				y: 1,
			};

			expect(
				calcRadialLinear(mouseEvent, chartInstance, 0, rAxisID),
			).toBeCloseTo(6.17, 5);
		});

		it("should calculate the correct value for data point 3 / 6 (south) dragged to the bottom", () => {
			const curIndex = 2;

			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: CHART_CENTER_POS_Y * 4.74, // to the bottom
			}));

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBeCloseTo(14.96, 2);
		});

		it("should calculate the correct value for data point 3 / 6 (south) dragged to the bottom if axis is reversed", () => {
			chartInstance.scales[rAxisID].options.reverse = true;

			const curIndex = 2;

			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: CHART_CENTER_POS_Y * 4.74, // to the bottom
			}));

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBeCloseTo(chartInstance.scales[rAxisID].max - 14.96, 2);
		});

		it("should calculate 0 for data point 3 / 6 (south) dragged above chart center", () => {
			const curIndex = 2;

			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: CHART_CENTER_POS_Y - 300, // to the top
			}));

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toEqual(0);
		});

		it("should calculate the value from the cursor distance for data point 5 / 6 (north-west) dragged to the left", () => {
			const curIndex = 4;

			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X - 300, // 300px to the left = 15 units (MOCK_DRAWING_AREA / (MOCK_MAX - MOCK_MIN) = 20px per unit)
				y: CHART_CENTER_POS_Y,
			}));

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toEqual(15);
		});

		it("should calculate 0 for a data point whose axis points away from the cursor (dragged to the bottom)", () => {
			const curIndex = 0;

			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: CHART_CENTER_POS_Y * 4.74, // to the bottom
			}));

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toEqual(0);
		});

		it("should return 0 when the dot product is negative", () => {
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: 25,
				y: 25,
			}));

			const curIndex = 0;

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBe(0);
		});

		it("should clamp the value to the max scale value if dragged out of bounds on x axis", () => {
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: 30000,
				y: CHART_CENTER_POS_Y,
			}));

			const curIndex = 0;

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBe(chartInstance.scales[rAxisID].max);
		});

		it("should clamp the value to the min scale value if dragged out of bounds on x axis", () => {
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: -30000,
				y: CHART_CENTER_POS_Y,
			}));

			const curIndex = 0;

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBe(chartInstance.scales[rAxisID].min);
		});

		it("should clamp the value to the max scale value if dragged out of bounds on y axis", () => {
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: 30000,
			}));

			const curIndex = 1;

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBe(chartInstance.scales[rAxisID].max);
		});

		it("should clamp the value to the min scale value if dragged out of bounds on y axis", () => {
			(getRelativePosition as Mock).mockImplementation(() => ({
				x: CHART_CENTER_POS_X,
				y: -30000,
			}));

			const curIndex = 1;

			const value = calcRadialLinear(
				mouseEvent,
				chartInstance,
				curIndex,
				rAxisID,
			);

			expect(value).toBe(chartInstance.scales[rAxisID].min);
		});
	});
});
