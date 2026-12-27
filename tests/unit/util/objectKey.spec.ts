import { describe, expect, it } from "vitest";

import type { DragDataState } from "../../../src";
import {
	getBarValue,
	getCoordinateKeys,
	getObjectKey,
	getValueAxisKey,
	isObjectDataPoint,
	setObjectKey,
} from "../../../src/util/objectKey";
import { isTestsConfigWhitelistItemAllowed } from "../../__utils__/testsConfig";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"objectKey",
)
	? describe
	: describe.skip)("objectKey", () => {
	it("tells object data points apart from numbers, arrays & null", () => {
		expect(isObjectDataPoint({ x: 1 })).toBe(true);
		expect(isObjectDataPoint(1)).toBe(false);
		expect(isObjectDataPoint([1, 2])).toBe(false);
		expect(isObjectDataPoint(null)).toBe(false);
	});

	it("reads plain, nested & escaped keys like chart.js, & undefined for non-objects", () => {
		expect(getObjectKey({ x: 1 }, "x")).toBe(1);
		expect(getObjectKey({ a: { b: { c: 3 } } }, "a.b.c")).toBe(3);
		expect(getObjectKey({ "a.b": 4 }, "a\\.b")).toBe(4);
		expect(getObjectKey({ x: 1 }, "y")).toBeUndefined();
		expect(getObjectKey(5, "x")).toBeUndefined();
		expect(getObjectKey([1], "0")).toBeUndefined();
	});

	it("sets a key on a copy, preserving the other properties & leaving the source untouched", () => {
		const source = { x: 1, y: 2, extra: "e" };
		const result = setObjectKey(source, "y", 10);

		expect(result).toStrictEqual({ x: 1, y: 10, extra: "e" });
		expect(source).toStrictEqual({ x: 1, y: 2, extra: "e" });
	});

	it("sets a nested key, copying only the objects along the path", () => {
		const untouched = { z: 1 };
		const source = { pos: { x: 1, y: 2 }, other: untouched };
		const result = setObjectKey(source, "pos.y", 10);

		expect(result).toStrictEqual({ pos: { x: 1, y: 10 }, other: untouched });
		expect(source.pos).toStrictEqual({ x: 1, y: 2 });
		expect(result.other).toBe(untouched);
	});

	it("keeps arrays along the path arrays", () => {
		const source = { vals: [3, 4] };
		const result = setObjectKey(source, "vals.1", 10);

		expect(result).toStrictEqual({ vals: [3, 10] });
		expect(Array.isArray(result.vals)).toBe(true);
		expect(source.vals).toStrictEqual([3, 4]);
	});

	// keys are split like chart.js's `resolveObjectKey` splits them, so that the value chart.js reads is the one written
	it.each([
		["an escaped dot", { "a.b": 1 }, "a\\.b", { "a.b": 10 }],
		[
			"an escaped dot in a nested key",
			{ a: { "b.c": 1 } },
			"a.b\\.c",
			{ a: { "b.c": 10 } },
		],
		["a trailing dot (ignored)", { a: 1 }, "a.", { a: 10 }],
		["an empty part (ending the path)", { a: { b: 1 } }, "a..b", { a: 10 }],
	])("sets a key with %s", (_description, source, key, expected) => {
		const result = setObjectKey(source, key, 10);

		expect(result).toStrictEqual(expected);
		expect(getObjectKey(result, key)).toBe(10);
	});

	describe("keys of the dragged dataset", () => {
		const state = (partial: Partial<DragDataState>) => partial as DragDataState;

		it.each([
			["the defaults without the parsing option", "line", false, ["x", "y"]],
			[
				"the parsing keys, with the default for a key that is not set",
				"bar",
				{ yAxisKey: "value" },
				["x", "value"],
			],
			["`r` for radial charts", "radar", false, ["r"]],
			["the parsing `key` for radial charts", "polarArea", { key: "v" }, ["v"]],
			["`value` for pie & doughnut charts", "pie", false, ["value"]],
			[
				"the parsing `key` for pie & doughnut charts",
				"doughnut",
				{ key: "v" },
				["v"],
			],
		] as const)("resolves %s", (_description, type, parsing, expected) => {
			expect(getCoordinateKeys(state({ type, parsing }))).toStrictEqual(
				expected,
			);
		});

		it("takes the value of a bar from the key of its value axis: y, or x for horizontal bars", () => {
			const barState = state({
					type: "bar",
					valueAxis: "y",
					parsing: { xAxisKey: "a", yAxisKey: "b" },
				}),
				horizontalBarState = { ...barState, valueAxis: "x" };

			expect(getValueAxisKey(barState)).toBe("b");
			expect(getValueAxisKey(horizontalBarState)).toBe("a");
			expect(getBarValue(barState, { a: 1, b: 2 })).toBe(2);
			expect(getBarValue(horizontalBarState, { a: 1, b: 2 })).toBe(1);
		});

		it("takes a bar that is not an object as its own value", () => {
			const barState = state({ type: "bar", parsing: false });

			expect(getBarValue(barState, 5)).toBe(5);
			expect(getBarValue(barState, [1, 5])).toStrictEqual([1, 5]);
		});
	});
});
