import { describe, expect, test } from "vitest";

import { roundValue } from "../../src";
import { isTestsConfigWhitelistItemAllowed } from "../__utils__/testsConfig";

(isTestsConfigWhitelistItemAllowed(
	"unit",
	"whitelistedTestCategories",
	"roundValue",
)
	? describe
	: describe.skip)("roundValue", () => {
	test.concurrent.each([
		// [value, decimal places, expected]
		[1.23456, 2, 1.23],
		[1.23456, 3, 1.235],
		[1.23456, 0, 1],
	])(
		"rounds %s to %s decimal places, giving %s",
		(value, decimalPlaces, expected) => {
			expect(roundValue(value, decimalPlaces)).toBe(expected);
		},
	);

	test.concurrent.each([
		[-1.23456, 2, -1.23],
		[-1.23456, 3, -1.235],
	])(
		"rounds negative number %s to %s decimal places, giving %s",
		(value, decimalPlaces, expected) => {
			expect(roundValue(value, decimalPlaces)).toBe(expected);
		},
	);

	test.concurrent("rounds half up and below half down", () => {
		expect(roundValue(1.5, 0)).toBe(2);
		expect(roundValue(1.4, 0)).toBe(1);
	});

	// `round` is an optional plugin option, so an absent or invalid precision must be a no-op
	test.concurrent.each([
		["undefined", undefined],
		["NaN", NaN],
		["negative", -1],
	])(
		"returns the value unchanged when the precision is %s",
		(_description, decimalPlaces) => {
			expect(roundValue(1.23456, decimalPlaces)).toBe(1.23456);
		},
	);
});
