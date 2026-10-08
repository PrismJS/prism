// RQL (Raven Query Language) is the SQL-like query language used by RavenDB, a document
// database. Queries written with RavenDB's high-level client APIs are translated into RQL
// under the hood, and RQL can also be written directly in the RavenDB Studio and via the
// low-level client API.
//
// Main reference: https://docs.ravendb.net/7.2/querying/rql/what-is-rql
//
// The keyword and operator lists below are derived from RavenDB's own production RQL
// tokenizer (the RavenDB Studio's query editor) and its ANTLR4 grammar (used by the
// Studio's autocomplete/syntax-check service), both in https://github.com/ravendb/ravendb.
// Any name followed by `(` is highlighted as a function, because the server resolves
// methods by name (`count`, `id`, `cmpxchg`, `spatial.point`, user-defined functions, ...).
//
// Not covered by this first version: the embedded JavaScript patch-script blocks that
// `select { ... }` and `update { ... }` open (see
// https://docs.ravendb.net/7.2/documents/patching-documents/overview) - those are highlighted
// as plain RQL text here rather than switching into a JavaScript sub-grammar.

import registry from '../registry.js';

/** @type {import('../types.d.ts').LanguageProto<'rql'>} */
const Self = {
	id: 'rql',
	grammar: {
		'comment': {
			pattern: /\/\/.*|\/\*[\s\S]*?\*\//,
			greedy: true,
		},
		'string': {
			pattern: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/,
			greedy: true,
		},
		// Must come before `keyword`, so that parameters named like a keyword (`$from`, `$order`)
		// are one token.
		'variable': /\$\w+/,
		'keyword':
			/(?<!\.)\b(?:all|and|as|between|by|declare|distinct|facet|filter|filter_limit|from|function|group|in|include|index|limit|load|match|not|offset|or|order|select|timeseries|update|where|with)\b(?!\.)/i,
		'function': {
			// ai.task / embedding.* / vector.search are vector-search & AI functions added in
			// recent RQL versions: https://docs.ravendb.net/7.2/ai-integration/vector-search/start
			// The first lookahead skips JavaScript statements inside `update { }` scripts.
			pattern:
				/\b(?!(?:catch|for|if|switch|while)\b)(?:(?:ai|embedding|spatial|vector)\.)?[a-z_]\w*(?=\s*\()/i,
		},
		'order-by-option': {
			pattern: /\b(?:asc|ascending|desc|descending)\b/i,
			alias: 'keyword',
		},
		'nulls-order': {
			pattern: /\bnulls\s+(?:first|last)\b/i,
			alias: 'keyword',
		},
		'type-cast': {
			pattern: /\b(?:alphaNumeric|double|long|string)\b/i,
			alias: 'keyword',
		},
		'boolean': /\b(?:false|true)\b/i,
		'null': {
			pattern: /\bnull\b/i,
			alias: 'keyword',
		},
		'special-token': {
			pattern: /@(?:all_docs|metadata)\b/,
			alias: 'builtin',
		},
		'number': /(?<![\w-])-?\d+(?:_\d*)*(?:\.\d+)?\b/,
		'operator': /[<>=!]+|&&|\|\|/,
		'punctuation': /[{}[\];(),.:]/,
	},
};

export default Self;

registry.add(Self);
