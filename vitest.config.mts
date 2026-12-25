import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "jsdom",
		setupFiles: ["tests/__setup__/vitestSetup.ts"],
		globalSetup: ["tests/__setup__/vitestGlobalSetup.ts"],
		coverage: {
			provider: "istanbul",
			include: ["src/**/*.ts"],
			// "text-summary" is printed to the console
			reporter: ["lcov", "text-summary"],
		},
		projects: [
			{
				extends: true,
				test: {
					name: "unit",
					include: ["tests/unit/**/*.spec.ts"],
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
