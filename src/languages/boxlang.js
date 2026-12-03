// BoxLang script (`.bx` classes and `.bxs` scripts).
//
// Based on the official grammar:
// https://github.com/ortus-boxlang/BoxLang/tree/development/src/main/antlr
//
// BoxLang is case-insensitive, so all word patterns use the `i` flag.

const identifier = /[a-z_$][\w$]*/.source;

// An interpolation `#expr#` inside of a string. Quoted strings inside of the expression are skipped over.
const interpolation = /#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')+#/.source;

// Types which can be used in type hints (parameters, return types and variable declarations)
const builtinTypes =
	/(?:any|array|binary|boolean|component|date|datetime|double|float|function|int|integer|long|numeric|query|set|string|struct|uuid|void|xml)/
		.source;

/**
 * Creates the grammar for the content of a string. Quotes and hashes are escaped by doubling them.
 *
 * @param {string} quote
 * @returns {import('../types.d.ts').Grammar}
 */
function stringContent (quote) {
	return {
		'escape': RegExp('##|' + quote + quote),
		'interpolation': {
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
		},
	};
}

/** @type {import('../types.d.ts').LanguageProto<'boxlang'>} */
export default {
	id: 'boxlang',
	alias: ['bx', 'bxs'],
	grammar: {
		'doc-comment': {
			pattern: /\/\*\*(?!\/)[\s\S]*?\*\//,
			greedy: true,
			alias: 'comment',
			inside: {
				'keyword': /@[a-z_][\w.-]*/i,
				'punctuation': /^\/\*\*|\*\/$|^\s*\*(?!\/)/m,
			},
		},
		'comment': {
			pattern: /\/\*[\s\S]*?\*\/|\/\/.*/,
			greedy: true,
		},

		// Template code embedded into a script, like ```<bx:output>#foo#</bx:output>```
		'component-island': {
			pattern: /```[\s\S]*?```/,
			greedy: true,
			inside: {
				'language-boxlang-template': {
					pattern: /(^```)[\s\S]+(?=```$)/,
					lookbehind: true,
					inside: 'boxlang-template',
				},
				'punctuation': /^```|```$/,
			},
		},

		'string': [
			{
				pattern: RegExp(
					/"(?:[^"#]|""|##|<interpolation>)*"/.source.replace(
						/<interpolation>/g,
						() => interpolation
					)
				),
				greedy: true,
				inside: stringContent('"'),
			},
			{
				pattern: RegExp(
					/'(?:[^'#]|''|##|<interpolation>)*'/.source.replace(
						/<interpolation>/g,
						() => interpolation
					)
				),
				greedy: true,
				inside: stringContent("'"),
			},
		],

		// `set{ 1, 2, 3 }` is a set literal. `set` is only a keyword here.
		'set-literal': {
			pattern: /\bset(?=\s*\{)/i,
			alias: 'keyword',
		},

		// @foo, @foo-bar.baz. An `@` after an identifier is a module qualifier like `foo.Bar@module` and is not matched.
		'annotation': {
			pattern: RegExp(
				/(^|[^\w$.@])@/.source + identifier + '(?:[-.]' + identifier + ')*',
				'i'
			),
			lookbehind: true,
			alias: 'punctuation',
		},

		'class-name': [
			// import java:foo.bar.Baz as alias; and new java:foo.Bar()
			{
				pattern: RegExp(
					/(\b(?:import|new)\s+)(?:<id>:(?!:))?<id>(?:\.<id>)*(?:\.\*)?(?:@<id>(?:[.-]<id>)*)?/.source.replace(
						/<id>/g,
						() => identifier
					),
					'i'
				),
				lookbehind: true,
				inside: {
					'namespace': RegExp(identifier + '(?=[.:](?!:))', 'i'),
					'punctuation': /[.:@*]/,
				},
			},
			// class Foo {} (named local classes)
			{
				pattern: RegExp(/(\bclass\s+)/.source + identifier + /(?![\w$]|\s*=)/.source, 'i'),
				lookbehind: true,
			},
			// String function foo() and MyClass[] function foo()
			{
				pattern: RegExp(
					/(^|[^\w$.])(?!(?:abstract|default|final|package|private|public|remote|static)(?![\w$]))/
						.source +
						identifier +
						/(?:\.[a-z_$][\w$]*)*(?:\[\])?(?=\s+function\b)/.source,
					'i'
				),
				lookbehind: true,
			},
			// Type hints: function foo( required string name, numeric age = 1 ) and var string foo = ""
			{
				pattern: RegExp(
					/(\b(?:final|required|static|var)\s+|[(,]\s*(?:required\s+)?)/.source +
						'(?:' +
						builtinTypes +
						')' +
						/\b(?:\[\])?(?=\s+[a-z_$])/.source,
					'i'
				),
				lookbehind: true,
			},
		],

		// Remaining `java:` and `bx:` prefixes as in `import java:java.util.List` or `bx:http url=...`
		'namespace': /\b(?:bx|java)(?=:[a-z_$])/i,

		'function-definition': {
			pattern: RegExp(/(\bfunction\s+)/.source + identifier + /(?=\s*\()/.source, 'i'),
			lookbehind: true,
			alias: 'function',
		},

		// Keywords are not highlighted when they are accessed as a member (`foo.default`)
		'keyword': {
			pattern:
				/(^|[^\w$.])(?:abort|abstract|as|assert|break|case|castas|catch|class|continue|default|do|else|exit|final|finally|for|function|if|import|in|include|instanceof|interface|lock|new|package|param|private|property|public|remote|required|rethrow|return|static|switch|thread|throw|transaction|try|var|when|while)(?![\w$])/i,
			lookbehind: true,
		},
		'boolean': /\b(?:false|true)\b/i,
		'constant': {
			pattern: /(^|[^\w$.])null(?![\w$])/i,
			lookbehind: true,
		},

		'function': {
			pattern: RegExp(/(^|[^\w$])/.source + identifier + /(?=\s*\()/.source, 'i'),
			lookbehind: true,
		},

		'number': [
			// .5, but not the end of a range like 1..5
			{
				pattern: /(^|[^.\w$])\.\d+(?:e[+-]?\d+)?\b/i,
				lookbehind: true,
			},
			/\b\d+(?:_\d+)*(?:\.\d+(?:_\d+)*)?(?:e[+-]?\d+)?\b/i,
		],

		'operator': [
			// bitwise operators: b|  b&  b^  b~  b<<  b>>  b>>>
			/\bb(?:>>>|<<|>>|[|&^~])/i,
			// word operators
			{
				pattern:
					/(^|[^\w$.])(?:and|contain|contains|does|eq|equal|eqv|ge|greater|gt|gte|imp|is|le|less|lt|lte|mod|neq|not|or|than|to|xor)(?![\w$])/i,
				lookbehind: true,
			},
			// symbol operators
			/>\.\.<|>\.\.|\.\.<|\.\.|\?:|[!=]==?|<>|[-+*/%&|^]=|[+-]{2}|&&|\|\||=>|->|::|[<>]=?|[-+*/%&^|!~=?]/,
		],

		'punctuation': /\.{3}|[{}[\]();,.:@#]/,
	},
};
