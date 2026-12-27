import { type ReactNode, useEffect, useRef, useState } from "react";

import { useDark } from "@rspress/core/runtime";

import type { Chart } from "chart.js";

import { demos } from "../../demos";

import "./Demo.css";

/**
 * A live demo from `demos/` above its source.
 * In MDX, wrap the code block of its source in it: `<Demo id="...">`, a ```` ```ts file="<root>/demos/....ts" ```` block, `</Demo>`.
 */
export default function Demo({
	id,
	children,
}: {
	id: string;
	children?: ReactNode;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const dark = useDark();
	const [visible, setVisible] = useState(false);
	const [fullscreen, setFullscreen] = useState(false);

	// charts are created lazily, once scrolled into view
	useEffect(() => {
		const observer = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) setVisible(true);
		});
		observer.observe(canvas.current!);

		return () => observer.disconnect();
	}, []);

	// (re)created on theme change, as Chart.js resolves its default colours at construction
	useEffect(() => {
		if (!visible) return;

		let chart: Chart | undefined;
		let cancelled = false;

		void (async () => {
			const [{ Chart }, { default: createChart }] = await Promise.all([
				import("chart.js"),
				demos.find((demo) => demo.id === id)!.load(),
			]);
			if (cancelled) return;

			// Chart.defaults.borderColor is left alone: changing it turns off the automatic dataset colours
			const { color, borderColor, backgroundColor } = getComputedStyle(
				canvas.current!,
			);
			Chart.defaults.color = color;
			Chart.defaults.scale.ticks.backdropColor = backgroundColor; // behind the tick labels of radar & polar area charts
			Chart.defaults.scale.grid.color = borderColor;
			Chart.defaults.maintainAspectRatio = false; // fill the container, also in fullscreen

			chart = createChart(canvas.current!);
		})();

		return () => {
			cancelled = true;
			chart?.destroy();
		};
	}, [id, visible, dark]);

	useEffect(() => {
		if (!fullscreen) return;

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setFullscreen(false);
		};
		document.addEventListener("keydown", onKeyDown);
		// the page behind the chart does not scroll
		document.body.style.overflow = "hidden";

		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.body.style.overflow = "";
		};
	}, [fullscreen]);

	// in the Markdown output for LLMs, a demo is just its source
	if (import.meta.env.SSG_MD) return children;

	return (
		<div className="demo">
			<div
				className={`demo__chart ${fullscreen ? "demo__chart--fullscreen" : ""}`}
			>
				<canvas ref={canvas} />
				<button
					type="button"
					className="demo__fullscreen"
					title={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen"}
					aria-label="Fullscreen"
					aria-pressed={fullscreen}
					onClick={() => setFullscreen(!fullscreen)}
				>
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<path
							d={
								fullscreen
									? "M3 3l10 10M13 3L3 13"
									: "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"
							}
						/>
					</svg>
				</button>
			</div>
			{children}
		</div>
	);
}
