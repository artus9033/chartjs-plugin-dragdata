import "./Compatibility.css";

const chartJsVersions = ["2.4 – 2.9", "3.0 – 3.9.0", "3.9.1 or later", "4.x"];

/** The versions of the plugin, each with whether it supports the Chart.js version of the same column. */
const pluginVersions: [version: string, ...supported: boolean[]][] = [
	["3.x", false, false, true, true],
	["2.3 or later", false, false, true, true],
	["2.0 – 2.2", false, true, true, false],
	["1.x", true, false, false, false],
];

/** A matrix of the Chart.js versions that each version of the plugin supports. */
export default function Compatibility() {
	return (
		<table className="compatibility">
			<thead>
				<tr>
					<th>chartjs-plugin-dragdata</th>
					{chartJsVersions.map((version) => (
						<th key={version}>Chart.js {version}</th>
					))}
				</tr>
			</thead>
			<tbody>
				{pluginVersions.map(([version, ...supported]) => (
					<tr key={version}>
						<th>{version}</th>
						{supported.map((yes, index) => (
							<td
								key={chartJsVersions[index]}
								className={`compatibility__${yes ? "yes" : "no"}`}
							>
								{yes ? "Yes" : "No"}
							</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}
