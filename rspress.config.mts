import { execFileSync } from "node:child_process";
import {
	existsSync,
	globSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";

import type { RsbuildPlugin } from "@rsbuild/core";
import { type RspressPlugin, defineConfig } from "@rspress/core";
import { pluginTypeDoc } from "@rspress/plugin-typedoc";

import { demos } from "./demos/index.ts";

/** Makes `<Demo>` available in every MDX page and generates the `/demos/` page from the registry in `demos/index.ts`. */
const pluginDemos: RspressPlugin = {
	name: "demos",
	markdown: {
		globalComponents: [`${import.meta.dirname}/docs/_components/Demo.tsx`],
	},
	addPages: () => [
		{
			routePath: "/demos/",
			content: [
				// the space of the (empty) sidebar goes to the content, for wide charts and sources
				"---\npageType: doc-wide\nsidebar: false\n---",
				"# Demos",
				"Each chart is live: drag its points. Below it is its complete source.",
				...demos.flatMap(({ id, title, description, category }, index) => [
					// the registry is ordered by category
					...(category === demos[index - 1]?.category
						? []
						: [`## ${category}`]),
					`### ${title} \\{#${id}}`,
					description,
					`<Demo id="${id}">\n\`\`\`ts file="<root>/demos/${id}.ts"\n\`\`\`\n</Demo>`,
				]),
			].join("\n\n"),
		},
	],
	// the demos used to be pages of their own (e.g. /bar.html): those URLs redirect to the demos page
	afterBuild(_config, isProd) {
		// the dev server also calls this hook, after every compilation
		if (!isProd) return;

		const outDir = `${import.meta.dirname}/doc_build`;

		for (const { id } of demos) {
			writeFileSync(
				`${outDir}/${id}.html`,
				`<!doctype html><meta http-equiv="refresh" content="0; url=demos/#${id}" />`,
			);
		}

		// the Markdown twins of the pages keep syntax that only the site understands: heading ids and code block files
		for (const file of globSync("**/*.{md,txt}", { cwd: outDir })) {
			const content = readFileSync(`${outDir}/${file}`, "utf8");
			writeFileSync(
				`${outDir}/${file}`,
				content
					.replace(/^(#+ .*) \\\{#[\w-]+\}$/gm, "$1")
					.replace(/^(```\w+) file="[^"]*"$/gm, "$1"),
			);
		}
	},
};

/**
 * Generates the list of the licenses page (`docs/_licenses.md`) with license-kit, for exactly the npm packages that
 * are bundled for the browser. As the list is part of the bundle it describes, a build that changes it runs again.
 */
function pluginLicenses(): RspressPlugin {
	const list = `${import.meta.dirname}/docs/_licenses.md`;
	// license-kit reports the dependencies of a package.json: this one lists the bundled packages
	const manifestDir = `${import.meta.dirname}/node_modules/.cache/licenses`;
	const manifest = `${manifestDir}/package.json`;
	let changed = false;

	// the page imports the list, so it has to exist before the first build
	if (!existsSync(list)) writeFileSync(list, "");

	return {
		name: "licenses",
		builderConfig: {
			plugins: [
				{
					name: "licenses",
					setup(api) {
						api.onAfterEnvironmentCompile(({ environment, stats }) => {
							// Only in a production build: the dev server bundles other packages, and would overwrite
							// the list of a build that runs next to it, which then runs again, endlessly.
							if (
								environment.name !== "web" ||
								environment.config.mode !== "production" ||
								!stats
							)
								return;

							const names = new Set<string>();
							for (const module of stats.compilation.modules) {
								// e.g. "chart.js" of ".../node_modules/chart.js/dist/chart.js"; not the ".rspress" temporary directory
								const name = module
									.nameForCondition()
									?.match(/.*\/node_modules\/((?:@[^/]+\/)?[^./][^/]*)/)?.[1];
								if (name) names.add(name);
							}

							const dependencies = Object.fromEntries(
								[...names].sort().map((name) => [name, "*"]),
							);
							const content = JSON.stringify({ dependencies }, null, "\t");
							if (
								readFileSync(list, "utf8") &&
								existsSync(manifest) &&
								readFileSync(manifest, "utf8") === content
							)
								return;

							mkdirSync(manifestDir, { recursive: true });
							writeFileSync(manifest, content);
							execFileSync("license-kit", [
								"report",
								...["--root", manifestDir],
								// the manifest is complete: nothing else is to be looked up
								...["--transitive-deps-mode", "none"],
								...["--dev-deps-mode", "none"],
								...["--format", "markdown"],
								...["--output", list],
							]);
							changed = true;
						});
					},
				} satisfies RsbuildPlugin,
			],
		},
		afterBuild(_config, isProd) {
			if (!isProd) return;

			// The page is not for search engines (it also has a `noindex` tag) nor for language models:
			// it is taken out of the sitemap and of the llms files, and has no Markdown twin.
			const outDir = `${import.meta.dirname}/doc_build`;
			const removals: [file: string, pattern: RegExp][] = [
				["sitemap.xml", /<url><loc>[^<]*\/licenses<\/loc>.*?<\/url>/],
				["llms.txt", /- \[[^\]]*\]\([^)]*\/licenses\.md\).*\n?/],
				// the section that only listed it
				["llms.txt", /\n## Others\n\s*(?=\n## |$)/],
				[
					"llms-full.txt",
					/---\nurl: [^\n]*\/licenses\.md\n---\n[^]*?(?=---\nurl: |$)/,
				],
			];
			for (const [file, pattern] of removals) {
				writeFileSync(
					`${outDir}/${file}`,
					readFileSync(`${outDir}/${file}`, "utf8").replace(pattern, ""),
				);
			}
			rmSync(`${outDir}/licenses.md`, { force: true });

			if (changed)
				execFileSync(process.execPath, process.argv.slice(1), {
					stdio: "inherit",
				});
		},
	};
}

export default defineConfig({
	root: "docs",
	siteOrigin: "https://artus9033.github.io",
	base: "/chartjs-plugin-dragdata/",
	title: "chartjs-plugin-dragdata",
	description: "Draggable data points for Chart.js",
	icon: "/icon.svg",
	globalStyles: `${import.meta.dirname}/docs/_components/home.css`,
	globalUIComponents: [`${import.meta.dirname}/docs/_components/Footer.tsx`],
	themeConfig: {
		socialLinks: [
			{
				icon: "github",
				mode: "link",
				content: "https://github.com/artus9033/chartjs-plugin-dragdata",
			},
		],
	},
	plugins: [
		pluginTypeDoc({
			// Only the types are public API. Mind that typedoc 0.28 crashes ("mini.matchOne is not a function") if the
			// entry point's directory has subdirectories, as the security override in pnpm-workspace.yaml forces minimatch 11 on it.
			entryPoints: ["src/types/index.ts"],
			// the options that the plugin would override in typedoc.json: a single page instead of one per type
			setup(app) {
				app.options.setValue("router", "module");
				app.options.setValue("pageTitleTemplates", { index: "API reference" });
				app.renderer.on("endPage", (page) => {
					page.contents = page.contents
						// `type X<TType> = object;` says nothing that the properties table below it does not
						?.replace(/```ts\ntype \w+(<\w+>)? = object;\n```\n\n/g, "")
						// the only type parameter is the chart type, which the descriptions explain
						.replace(/#### Type Parameters\n\n(\|.*\n)+\n/g, "")
						// an option without a default has none to show
						.replace(/\| `undefined` \|/g, "| – |");
				});
			},
		}),
		pluginDemos,
		pluginLicenses(),
	],
	builderConfig: {
		// its `paths` resolve the plugin's package name, which the demos import like an application would, to src/
		source: { tsconfigPath: "tsconfig.docs.json" },
	},
});
