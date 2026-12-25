import { defineConfig } from "vitest/config";

const d3Mock = (name: string) =>
	`${import.meta.dirname}/tests/unit/__mocks__/${name}.ts`;

export default defineConfig({
	test: {
		environment: "jsdom",
		setupFiles: ["tests/__setup__/vitestSetup.ts"],
		globalSetup: ["tests/__setup__/vitestGlobalSetup.ts"],
		coverage: {
			provider: "istanbul",
			include: ["src/**/*.ts"],
			reporter: ["lcov", "json"],
		},
		projects: [
			{
				extends: true,
				test: {
					name: "unit",
					include: ["tests/unit/**/*.spec.ts"],
					// unit tests never drive real drag gestures, so D3 is replaced with mocks
					alias: {
						"d3-drag": d3Mock("d3-drag"),
						"d3-selection": d3Mock("d3-selection"),
					},
				},
			},
			{
				extends: true,
				test: {
					name: "integration",
					include: ["tests/integration/**/*.spec.{ts,tsx}"],
				},
			},
		],
	},
});
