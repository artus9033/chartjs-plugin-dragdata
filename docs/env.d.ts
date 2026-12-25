interface ImportMeta {
	readonly env: {
		/** Set by Rspress while it renders the pages to Markdown for LLMs. */
		readonly SSG_MD: boolean;
	};
}

declare module "*.css";
