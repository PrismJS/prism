import { insertBefore } from '../util/language-util.js';
import boxlang from './boxlang.js';
import markup from './markup.js';
import sql from './sql.js';

// BoxLang templates (`.bxm`).
//
// Like PHP or CFML, a template is a host document (usually HTML, with embedded CSS and JavaScript) which contains
// BoxLang. Everything that is not BoxLang is highlighted as markup (the `inner` language).
//
// Based on the official grammar:
// https://github.com/ortus-boxlang/BoxLang/tree/development/src/main/antlr

// An interpolation `#expr#`. Quoted strings inside of the expression are skipped over.
const interpolation = /#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')+#/.source;

// Either an interpolation or an escaped hash (`##`). This is a single alternative so that `##` has exactly one way to be matched.
const hashOrInterpolation = /#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')*#/.source;

// The types the runtime knows about and the formats a query or remote function can return
const internalTypes =
	'any|array|bigdecimal|biginteger|binary|bit|boolean|byte|char|class|closure|collection|component|date|datetime|decimal|double|email|file|float|function|guid|int|integer|key|lambda|list|long|null|number|numeric|object|query|set|short|stream|string|stringbuilder|struct|throwable|time|timestamp|udf|uuid|variablename|void|xml';
const returnFormats = 'array|json|plain|query|struct|wddx|xml';

// The value of a component attribute. Attribute values can contain interpolations.
const attrValue =
	/"(?:[^"#]|""|<hash>)*"|'(?:[^'#]|''|<hash>)*'|(?:[^\s"'=<>`/]|\/(?!>))+/.source.replace(
		/<hash>/g,
		() => hashOrInterpolation
	);

// The body of a component which holds an expression instead of attributes, like `<bx:set x = 1>`.
// `>` ends the component, except in `->` and `=>`, in quoted strings and in parentheses.
const expression = /(?:[=-]>|[^>"'(]|"[^"]*"|'[^']*'|\((?:[^()"']|"[^"]*"|'[^']*')*\))*/.source;

/**
 * The token for an interpolation `#expr#`.
 *
 * @type {import('../types.d.ts').GrammarToken}
 */
const interpolationToken = {
	pattern: RegExp(interpolation),
	inside: {
		'interpolation-punctuation': {
			pattern: /^#|#$/,
			alias: 'punctuation',
		},
		'expression': {
			pattern: /[\s\S]+/,
			inside: 'boxlang',
		},
	},
};

/**
 * Creates the grammar of the string `<bx:name ...>`, `</bx:name>` and `<bx:name ... />`.
 *
 * @type {import('../types.d.ts').Grammar}
 */
const tagInside = {
	'tag': {
		pattern: /^<\/?bx:[^\s>/]*/i,
		inside: {
			'punctuation': /^<\/?/,
			'namespace': /^[^\s>/:]+:/,
		},
	},
	// returntype="array", returnformat="json" and type="numeric"
	'return-format': {
		pattern: RegExp(
			`(\\breturn(?:format|type)\\s*=\\s*)(?:"(?:${returnFormats})"|'(?:${returnFormats})')`,
			'i'
		),
		lookbehind: true,
		alias: 'builtin',
	},
	'builtin-type': {
		pattern: RegExp(
			`(\\b(?:return)?type\\s*=\\s*)(?:"(?:${internalTypes})(?:\\[\\])?"|'(?:${internalTypes})(?:\\[\\])?')`,
			'i'
		),
		lookbehind: true,
		alias: 'builtin',
	},
	'attr-value': {
		pattern: RegExp(/(=\s*)/.source + '(?:' + attrValue + ')'),
		lookbehind: true,
		inside: {
			'interpolation': interpolationToken,
			'punctuation': {
				pattern: /^["']|["']$/,
				greedy: true,
			},
		},
	},
	'punctuation': /\/?>$|=/,
	'attr-name': /[^\s>/=]+/,
};

/**
 * Creates the grammar for expression components like `<bx:set x = 1>` and `<bx:if x GT 1>`.
 *
 * @type {import('../types.d.ts').Grammar}
 */
const expressionTagInside = {
	'tag': {
		pattern: /^<bx:[a-z]+/i,
		inside: {
			'punctuation': /^</,
			'namespace': /^[^\s>/:]+:/,
		},
	},
	'punctuation': /\/?>$/,
	'language-boxlang': {
		pattern: /[\s\S]+/,
		inside: 'boxlang',
	},
};

/**
 * Creates a pattern for nested comments. BoxLang template comments (`<!--- --->`) can be nested.
 *
 * @param {number} depth
 * @returns {RegExp}
 */
function comment (depth) {
	// Every alternative starts with a different character, so that the pattern cannot backtrack exponentially.
	let body = /[^<-]|-(?!-->)|<(?!!---)/.source;
	for (let i = 0; i < depth; i++) {
		body = /[^<-]|-(?!-->)|<(?:!---(?:<self>)*--->|(?!!---))/.source.replace(
			/<self>/g,
			() => body
		);
	}
	return RegExp('<!---(?:' + body + ')*--->');
}

/**
 * The tokens which can appear anywhere in a template.
 *
 * @type {import('../types.d.ts').Grammar}
 */
const templateTokens = {
	// The names of these tokens must not clash with the ones of markup, because markup is merged into the grammar of `output`.
	'bx-comment': {
		pattern: comment(2),
		greedy: true,
		alias: 'comment',
	},

	// <bx:script> ... </bx:script>
	'script-island': {
		pattern: /<bx:script\b[^>]*>[\s\S]*?<\/bx:script\s*>/i,
		greedy: true,
		inside: {
			'language-boxlang': {
				pattern: /(^<bx:script\b[^>]*>)[\s\S]+?(?=<\/bx:script\s*>$)/i,
				lookbehind: true,
				inside: 'boxlang',
			},
			'tag': {
				pattern: /^<bx:script\b[^>]*>|<\/bx:script\s*>$/i,
				inside: tagInside,
			},
		},
	},

	// <bx:set x = 1 />, <bx:if x gt 1>, <bx:elseif ...>, <bx:return ...>
	'expression-tag': {
		pattern: RegExp(
			/<bx:(?:elseif|if|return|set)(?![\w:-])/.source + expression + /\/?>/.source,
			'i'
		),
		greedy: true,
		alias: 'tag',
		inside: expressionTagInside,
	},

	// <bx:http url="..." /> and </bx:http>
	'bx-tag': {
		alias: 'tag',
		pattern: RegExp(
			/<\/?bx:[a-z_][\w:-]*(?:\s+[^\s"'=<>/#]+(?:\s*=\s*(?:<value>))?)*\s*\/?>/.source.replace(
				/<value>/g,
				() => attrValue
			),
			'i'
		),
		greedy: true,
		inside: tagInside,
	},
};

/**
 * Creates the pattern for a component with a body which is evaluated: `<bx:name ...> ... </bx:name>`.
 *
 * @param {string} name
 * @returns {RegExp}
 */
function evaluatedBlock (name) {
	return RegExp(`<bx:${name}\\b(?:[^>"']|"[^"]*"|'[^']*')*>[\\s\\S]*?<\\/bx:${name}\\s*>`, 'i');
}

/** @type {import('../types.d.ts').LanguageProto<'boxlang-template'>} */
export default {
	id: 'boxlang-template',
	alias: 'bxm',
	require: [boxlang, markup, sql],
	inner: markup,
	grammar ({ extend }) {
		// Markup, but the attribute values of HTML tags can contain interpolations: <a href="#url#">
		const html = extend('markup', {});
		const tag =
			/** @type {import('../types.d.ts').GrammarToken & { inside: import('../types.d.ts').Grammar }} */ (
				html.tag
			);
		const attrValue =
			/** @type {import('../types.d.ts').GrammarToken & { inside: import('../types.d.ts').Grammar }} */ (
				tag.inside['attr-value']
			);
		insertBefore(attrValue.inside, 'punctuation', {
			'interpolation': interpolationToken,
		});

		// In SQL `#` starts a comment in some dialects, but in BoxLang it starts an interpolation.
		const sqlWithInterpolation = extend('sql', {
			comment: {
				pattern: /(^|[^\\])(?:\/\*[\s\S]*?\*\/|(?:--|\/\/).*)/,
				lookbehind: true,
			},
		});

		/** @type {import('../types.d.ts').Grammar} */
		const htmlTokens = {};
		for (const key in html) {
			if (!key.startsWith('$')) {
				htmlTokens[key] = html[key];
			}
		}

		return {
			// The body of `<bx:output>` is evaluated: `#expr#` is interpolated. Everywhere else (CSS colors, anchors, ...)
			// it is plain text.
			'output': {
				pattern: evaluatedBlock('output'),
				greedy: true,
				inside: {
					...templateTokens,
					...htmlTokens,
					'escape': /##/,
					'interpolation': interpolationToken,
				},
			},

			// The body of `<bx:query>` is SQL and is evaluated as well.
			'query': {
				pattern: evaluatedBlock('query'),
				greedy: true,
				inside: {
					...templateTokens,
					'sql-string-literal': {
						alias: 'string',
						pattern: /'(?:[^']|'')*'/,
						greedy: true,
						inside: {
							'interpolation': interpolationToken,
						},
					},
					'escape': /##/,
					'interpolation': interpolationToken,
					$rest: sqlWithInterpolation,
				},
			},

			...templateTokens,
			$inner: html,
		};
	},
};
