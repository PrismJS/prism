import sql from './sql.js';

// BoxLang script (`.bx` classes and `.bxs` scripts).
//
// Based on the official grammar:
// https://github.com/ortus-boxlang/BoxLang/tree/development/src/main/antlr
//
// BoxLang is case-insensitive, so all word patterns use the `i` flag.

const id = /[a-z_$][\w$]*/.source;

// A type: `string`, `models.User`, `java:java.util.List` or `Foo[]`. Types can be any class name or path.
const type = `(?:${id}:(?!:))?${id}(?:\\.${id})*(?:\\[\\])?`;

// The name of an attribute (or annotation) is followed by `=` or `:`: `extends=`, `output=`, `foo-bar.baz:`
const attrNameSource = `${id}(?:[-.]${id})*`;
const attrName = RegExp(attrNameSource + /(?=\s*[=:](?![=>:]))/.source, 'i');

// The value of an attribute: `"x"`, `'x'` or `x`
const attrValue = /"[^"]*"|'[^']*'|[^\s{};"']+/.source;

// An interpolation `#expr#` inside of a string. Quoted strings inside of the expression are skipped over.
const interpolation = /#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')+#/.source;

// Balanced parentheses (up to 3 levels), which skip over strings
const parens = /\((?:[^()"']|"[^"]*"|'[^']*'|\((?:[^()"']|"[^"]*"|'[^']*'|\([^()]*\))*\))*\)/
	.source;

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
 * Creates the grammar for the content of a string. Quotes and hashes are escaped by doubling them.
 *
 * @param {string} quote
 * @returns {import('../types.d.ts').Grammar}
 */
function stringContent (quote) {
	return {
		'escape': RegExp('##|' + quote + quote),
		'interpolation': interpolationToken,
	};
}

/**
 * The patterns for `"double"` and `'single'` quoted strings.
 *
 * @type {import('../types.d.ts').GrammarToken[]}
 */
const stringTokens = [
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
];

/**
 * The strings inside of regions. `$rest` overwrites tokens with the same name, so these have a unique name and an alias.
 *
 * @type {import('../types.d.ts').GrammarToken[]}
 */
const regionStrings = stringTokens.map(token => ({ ...token, alias: 'string' }));

/** @type {import('../types.d.ts').LanguageProto<'boxlang'>} */
export default {
	id: 'boxlang',
	alias: ['bx', 'bxs'],
	require: sql,
	grammar ({ extend }) {
		// In SQL `#` starts a comment in some dialects, but in BoxLang it starts an interpolation.
		const sqlWithInterpolation = extend('sql', {
			comment: {
				pattern: /(^|[^\\])(?:\/\*[\s\S]*?\*\/|(?:--|\/\/).*)/,
				lookbehind: true,
			},
		});

		// The SQL of `queryExecute( "SELECT ..." )`: SQL strings can contain interpolations as well
		/** @type {import('../types.d.ts').Grammar} */
		const sqlBody = {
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
		};

		return {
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

			// The first argument of queryExecute( "SELECT ..." ) or queryExecute( sql = "SELECT ..." ) is SQL
			'sql-string': {
				pattern: RegExp(
					/(\bqueryExecute\s*\(\s*(?:sql\s*=\s*)?)(?:<dq>|<sq>)/.source
						.replace(/<dq>/g, () => stringTokens[0].pattern.source)
						.replace(/<sq>/g, () => stringTokens[1].pattern.source),
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'language-sql': {
						pattern: /(^["'])[\s\S]+(?=["']$)/,
						lookbehind: true,
						inside: sqlBody,
					},
					'string': /^["']|["']$/,
				},
			},

			'string': stringTokens,

			// `set{ 1, 2, 3 }` is a set literal. `set` is only a keyword here.
			'set-literal': {
				pattern: /\bset(?=\s*\{)/i,
				alias: 'keyword',
			},

			// @singleton, @foo-bar.baz, @foo( "bar", 1 ). Very similar to annotations in Java.
			// An `@` after an identifier is a module qualifier like `foo.Bar@module` and is not matched.
			'annotation': {
				pattern: RegExp(
					/(^|[^\w$.@])@/.source + attrNameSource + '(?:' + parens + ')?',
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'annotation-name': {
						pattern: /^@[^\s(]+/,
						alias: 'class-name',
						inside: {
							'punctuation': /^@/,
						},
					},
					$rest: 'boxlang',
				},
			},

			// class extends="Base" implements="IFoo" {  and  class Foo {  and  interface {
			'class-header': {
				pattern: RegExp(
					/((?:^|[^\w$.])(?:class|interface)(?![\w$]))/.source +
						/(?:[^{};"']|"[^"]*"|'[^']*')*(?=\{)/.source,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'header-class-name': {
						alias: 'class-name',
						pattern: RegExp(
							/(^\s*)/.source + `${id}(?:\\.${id})*` + /(?![\w$.]|\s*[=:])/.source,
							'i'
						),
						lookbehind: true,
					},
					'attr-name': attrName,
					$rest: 'boxlang',
				},
			},

			// property name="foo" type="string" default="bar";
			'property-attributes': {
				pattern: RegExp(
					/((?:^|[^\w$.])property(?![\w$]))/.source +
						/(?:[^;{}"']|"[^"]*"|'[^']*')+/.source,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'attr-name': attrName,
					$rest: 'boxlang',
				},
			},

			// function foo() output=false hint="..." {
			'function-attributes': {
				pattern: RegExp(
					`((?:^|[^\\w$.])function(?:\\s+${id})?\\s*${parens})` +
						`(?:\\s+${attrNameSource}(?:\\s*[=:](?!:)\\s*(?:${attrValue}))?)+` +
						/(?=\s*\{)/.source,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'attr-name': attrName,
					$rest: 'boxlang',
				},
			},

			// bx:http url="..." method="get" {
			'component-attributes': {
				pattern: RegExp(
					/(\bbx:[a-z_][\w-]*)/.source +
						`(?:\\s+${attrNameSource}(?:\\s*=\\s*(?:${attrValue}))?)+`,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'attr-name': attrName,
					$rest: 'boxlang',
				},
			},

			// function foo( required models.User user, numeric age = 1 ) {
			// The type can be any class name or path.
			'function-parameters': {
				pattern: RegExp(
					/((?:^|[^\w$.])function(?![\w$]))/.source + `(?:\\s+${id})?\\s*` + parens,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'function-name': {
						alias: ['function-definition', 'function'],
						pattern: RegExp(/(^\s+)/.source + id + /(?=\s*\()/.source, 'i'),
						lookbehind: true,
					},
					'quoted-string': regionStrings,
					'parameter-type': {
						alias: 'class-name',
						pattern: RegExp(
							/((?:\(|,)\s*(?:required\s+)?)(?!(?:default|required)(?![\w$]))/
								.source +
								type +
								`(?=\\s+(?!(?:default|required)(?![\\w$]))[a-z_$])`,
							'i'
						),
						lookbehind: true,
					},
					$rest: 'boxlang',
				},
			},

			'class-name': [
				// import java:foo.bar.Baz as alias; and new java:foo.Bar()
				{
					pattern: RegExp(
						/(\b(?:import|new)\s+)(?:<id>:(?!:))?<id>(?:\.<id>)*(?:\.\*)?(?:@<id>(?:[.-]<id>)*)?/.source.replace(
							/<id>/g,
							() => id
						),
						'i'
					),
					lookbehind: true,
					inside: {
						'namespace': RegExp(id + '(?=[.:](?!:))', 'i'),
						'punctuation': /[.:@*]/,
					},
				},
				// class Foo {} (named local classes)
				{
					pattern: RegExp(/(\bclass\s+)/.source + id + /(?![\w$]|\s*=)/.source, 'i'),
					lookbehind: true,
				},
				// String function foo() and MyClass[] function foo()
				{
					pattern: RegExp(
						/(^|[^\w$.])(?!(?:abstract|default|final|package|private|public|remote|static)(?![\w$]))/
							.source +
							id +
							/(?:\.[a-z_$][\w$]*)*(?:\[\])?(?=\s+function\b)/.source,
						'i'
					),
					lookbehind: true,
				},
				// var models.User user = new models.User()
				{
					pattern: RegExp(
						/((?:^|[^\w$.])(?:(?:final|static|var)\s+)+)(?!(?:final|static|var)(?![\w$]))/
							.source +
							type +
							`(?=\\s+${id}\\s*(?:=(?![=>])|;|,|\\)|$))`,
						'im'
					),
					lookbehind: true,
				},
				// catch ( models.MyException e ) {
				{
					pattern: RegExp(/(\bcatch\s*\(\s*)/.source + type + `(?=\\s+[a-z_$])`, 'i'),
					lookbehind: true,
				},
				// x castas models.User and x instanceof models.User
				{
					pattern: RegExp(/(\b(?:castas|instanceof)\s+)/.source + type, 'i'),
					lookbehind: true,
				},
			],

			// Remaining `java:` and `bx:` prefixes as in `import java:java.util.List` or `bx:http url=...`
			'namespace': /\b(?:bx|java)(?=:[a-z_$])/i,

			'function-definition': {
				pattern: RegExp(/(\bfunction\s+)/.source + id + /(?=\s*\()/.source, 'i'),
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
				pattern: RegExp(/(^|[^\w$])/.source + id + /(?=\s*\()/.source, 'i'),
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
		};
	},
};
