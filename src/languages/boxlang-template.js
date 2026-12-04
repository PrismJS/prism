import boxlang, {
	getSqlWithInterpolation,
	hashOrInterpolation,
	internalTypes,
	interpolationToken,
	returnFormats,
} from './boxlang.js';
import markup from './markup.js';
import sql from './sql.js';

// BoxLang templates (`.bxm`).
//
// Like PHP or CFML, a template is a host document (usually HTML, with embedded CSS and JavaScript) which contains
// BoxLang. Everything that is not BoxLang is highlighted as markup (the `inner` language).
//
// Based on the official grammar:
// https://github.com/ortus-boxlang/BoxLang/tree/development/src/main/antlr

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
			`(?<=\\breturn(?:format|type)\\s*=\\s*)(?:"(?:${returnFormats})"|'(?:${returnFormats})')`,
			'i'
		),
		alias: 'builtin',
	},
	'builtin-type': {
		pattern: RegExp(
			`(?<=\\b(?:return)?type\\s*=\\s*)(?:"(?:${internalTypes})(?:\\[\\])?"|'(?:${internalTypes})(?:\\[\\])?')`,
			'i'
		),
		alias: 'builtin',
	},
	'attr-value': {
		pattern: RegExp(/(?<==\s*)/.source + '(?:' + attrValue + ')'),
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
				pattern: /(?<=^<bx:script\b[^>]*>)[\s\S]+?(?=<\/bx:script\s*>$)/i,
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
		// `#` is only evaluated in some places (`<bx:output>`, `<bx:query>` and `bx:` tag attributes), so plain HTML is plain markup.
		// The interpolations in the body of `<bx:output>` are cut out of the text before it is highlighted as markup (`$inner`), so
		// they cannot break tags and attributes: `<a title="#encode( "x" )#">`.
		const sqlWithInterpolation = getSqlWithInterpolation(extend);

		return {
			// The body of `<bx:output>` is evaluated: `#expr#` is interpolated. Everywhere else (CSS colors, anchors, ...)
			// it is plain text.
			'output': {
				pattern: evaluatedBlock('output'),
				greedy: true,
				inside: {
					...templateTokens,
					'interpolation': interpolationToken,
					'escape': /##/,
					$inner: 'markup',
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
							'escape': /##/,
						},
					},
					'interpolation': interpolationToken,
					'escape': /##/,
					$rest: sqlWithInterpolation,
				},
			},

			...templateTokens,
			$inner: 'markup',
		};
	},
};
