import { withBase } from "@rspress/core/runtime";

import "./Footer.css";

/** The footer of every page. Search engines are told not to follow the link, as the licenses page is not to be indexed. */
export default function Footer() {
	return (
		<footer className="site-footer">
			<a href={withBase("/licenses")} rel="nofollow">
				OSS Licenses
			</a>
		</footer>
	);
}
