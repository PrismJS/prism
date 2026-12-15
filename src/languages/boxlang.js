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

// The scopes of BoxLang. See https://boxlang.ortusbooks.com/boxlang-language/variable-scopes
const scopes =
	'application|arguments|attributes|bxfile|bxhttp|bxthread|caller|cgi|client|cluster|cookie|form|local|request|server|session|thread|url|variables';

// The types the runtime knows about, which can be used in type hints, casts and `type=` attributes
export const internalTypes =
	'any|array|bigdecimal|biginteger|binary|bit|boolean|byte|char|class|closure|collection|component|date|datetime|decimal|double|email|file|float|function|guid|int|integer|key|lambda|list|long|null|number|numeric|object|query|set|short|stream|string|stringbuilder|struct|throwable|time|timestamp|udf|uuid|variablename|void|xml';

// The formats a query or a remote function can return: `returnType: "array"` and `returnFormat="json"`
export const returnFormats = 'array|json|plain|query|struct|wddx|xml';

// The type of a parameter: `string x`, `required models.User user`
/** @type {import('../types.d.ts').GrammarToken} */
const parameterType = {
	alias: 'class-name',
	pattern: RegExp(
		/((?:\(|,)\s*(?:required\s+)?)(?!(?:default|required)(?![\w$]))/.source +
			type +
			`(?=\\s+(?!(?:default|required)(?![\\w$]))[a-z_$])`,
		'i'
	),
	lookbehind: true,
	inside: undefined,
};

// Inside of a type: the internal types are highlighted differently than the names of classes
/** @type {import('../types.d.ts').Grammar} */
const typeInside = {
	'builtin-type': {
		pattern: RegExp(`^(?:${internalTypes})(?:\\[\\])?$`, 'i'),
		alias: 'builtin',
	},
};
parameterType.inside = typeInside;

// An interpolation `#expr#` inside of a string. Quoted strings inside of the expression are skipped over.
// The `#` starts an interpolation only after an even number of hashes: `###1#` is an escaped hash `##` and then `#1#`.
// Words that are keywords only when a statement-like construct follows. They are plain names in `if ( param.required )`,
// `for ( var property in props )` and `thread = x`.
const weakKeywords = 'assert|include|lock|param|property|required|thread|transaction|when';
const wordOperators =
	'and|castas|contains|eq|equal|ge|gt|gte|in|instanceof|is|isnot|le|lt|lte|mod|neq|not|or|xor';

const interpolation = /(?<=(?:^|[^#])(?:##)*)#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')+#/.source;

// Either an interpolation or an escaped hash (`##`). This is a single alternative so that `##` has exactly one way to be matched.
export const hashOrInterpolation = /#(?:[^#"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')*#/.source;

// Balanced parentheses (up to 3 levels), which skip over strings
const parens = /\((?:[^()"']|"[^"]*"|'[^']*'|\((?:[^()"']|"[^"]*"|'[^']*'|\([^()]*\))*\))*\)/
	.source;

/**
 * The token for an interpolation `#expr#`.
 *
 * @type {import('../types.d.ts').GrammarToken}
 */
export const interpolationToken = {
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
		// The interpolation comes first: in `#a##b#` the `##` closes one interpolation and opens the next one.
		'interpolation': interpolationToken,
		// The first and the last quote belong to the string: `""` is an empty string, not an escape.
		// It is greedy, so that `^` and `$` are the start and the end of the whole string, not of the text between interpolations.
		'escape': {
			pattern: quote === '"' ? /(?<!^)""(?!$)|##/ : /##|(?<!^)''(?!$)/,
			greedy: true,
		},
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
			/"(?:[^"#]|""|<hash>)*"/.source.replace(/<hash>/g, () => hashOrInterpolation)
		),
		greedy: true,
		inside: stringContent('"'),
	},
	{
		pattern: RegExp(
			/'(?:[^'#]|''|<hash>)*'/.source.replace(/<hash>/g, () => hashOrInterpolation)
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

/**
 * The tokens for the values of `returnType`, `returnFormat` and `type` attributes: `returnFormat="json"`, `type="numeric"`.
 * They are used in attribute regions, so they are not matched in other strings.
 *
 * @type {import('../types.d.ts').Grammar}
 */
export const attributeTypeTokens = {
	'return-format': {
		pattern: RegExp(
			`(?<=\\breturn(?:format|type)["']?\\s*[=:]\\s*)(?:'(?:${returnFormats})'|"(?:${returnFormats})")`,
			'i'
		),
		greedy: true,
		alias: 'builtin',
	},
	'builtin-type': {
		pattern: RegExp(
			`(?<=\\b(?:return)?type["']?\\s*[=:]\\s*)(?:"(?:${internalTypes})(?:\\[\\])?"|'(?:${internalTypes})(?:\\[\\])?')`,
			'i'
		),
		greedy: true,
		alias: 'builtin',
	},
};

/**
 * The grammar for the SQL of queries: `queryExecute( "SELECT ..." )` and `<bx:query>`. In BoxLang `#expr#` is an interpolation and
 * `#` does not start a comment. Strings and quoted identifiers can contain interpolations as well.
 *
 * @param {(id: string, ref: any) => import('../types.d.ts').Grammar} extend
 * @returns {import('../types.d.ts').Grammar}
 */
export function sqlBody (extend) {
	/** @type {Record<string, any>} */
	const sqlGrammar = extend('sql', {
		comment: {
			pattern: /(?<!\\)(?:\/\*[\s\S]*?\*\/|(?:--|\/\/).*)/,
		},
	});
	// The greedy SQL tokens would swallow interpolations inside of them: `#col#`
	for (const name of ['identifier', 'string']) {
		const token = sqlGrammar[name];
		sqlGrammar[name] = {
			...token,
			inside: {
				'interpolation': interpolationToken,
				...token.inside,
			},
		};
	}

	return {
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
		$rest: sqlGrammar,
	};
}

/** @type {import('../types.d.ts').LanguageProto<'boxlang'>} */
export default {
	id: 'boxlang',
	alias: ['bx', 'bxs'],
	require: sql,
	grammar ({ extend }) {
		// The SQL of `queryExecute( "SELECT ..." )`
		const sql = sqlBody(extend);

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
						pattern: /(?<=^```)[\s\S]+(?=```$)/,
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
						pattern: /(?<=^["'])[\s\S]+(?=["']$)/,
						inside: sql,
					},
					'string': /^["']|["']$/,
				},
			},

			// `returnType: "array"` of queryExecute options. The other attribute types are not matched in structs: `{ "type": "object" }`
			'return-format': attributeTypeTokens['return-format'],
			'string': stringTokens,

			// @singleton, @foo-bar.baz, @foo( "bar", 1 ). Very similar to annotations in Java.
			// An `@` after an identifier is a module qualifier like `foo.Bar@module` and is not matched.
			'annotation': {
				pattern: RegExp(
					/(?<![\w$.@])@/.source + attrNameSource + '(?:' + parens + ')?',
					'i'
				),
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
						/(?:[^{};"']|"[^"]*"|'[^']*')+(?=\{)/.source,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'header-class-name': {
						alias: 'class-name',
						pattern: RegExp(
							/(?<=^\s*)/.source + `${id}(?:\\.${id})*` + /(?![\w$.]|\s*[=:])/.source,
							'i'
						),
					},
					'attr-name': attrName,
					$rest: 'boxlang',
				},
			},

			// property name="foo" type="string" default="bar";
			'property-attributes': {
				pattern: RegExp(
					/((?:^|[^\w$.])property(?=\s+(?!(?:<ops>)(?![\w$]))[a-z_$]))/.source.replace(
						'<ops>',
						wordOperators
					) + /(?:[^;{}"']|"[^"]*"|'[^']*')+/.source,
					'i'
				),
				lookbehind: true,
				greedy: true,
				inside: {
					// property String name;
					'property-type': {
						alias: 'class-name',
						pattern: RegExp(
							/(^\s*)/.source + type + `(?=\\s+${id}(?![\\w$]|\\s*[=:]))`,
							'i'
						),
						lookbehind: true,
						inside: typeInside,
					},
					...attributeTypeTokens,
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
					...attributeTypeTokens,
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
					...attributeTypeTokens,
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
						pattern: RegExp(/(?<=^\s+)/.source + id + /(?=\s*\()/.source, 'i'),
					},
					'quoted-string': regionStrings,
					'parameter-type': parameterType,
					$rest: 'boxlang',
				},
			},

			// ( string x ) -> x.len()
			'lambda-parameters': {
				// Only lambdas with a typed parameter: `( string x ) -> x`. The others need no extra token.
				pattern:
					/\((?=[^(){};"'=]*?[\w$\]]\s+[a-z_$])(?:[^(){};"']|"[^"]*"|'[^']*')*\)(?=\s*(?:->|=>))/,
				greedy: true,
				inside: {
					'quoted-string': regionStrings,
					'parameter-type': parameterType,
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
						/(?<![\w$.])(?!(?:abstract|default|false|final|null|package|private|public|remote|static|true)(?![\w$]))/
							.source +
							id +
							/(?:\.[a-z_$][\w$]*)*(?:\[\])?(?=[ \t]+function\b)/.source,
						'i'
					),
					inside: typeInside,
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
					inside: typeInside,
				},
				// catch ( models.MyException e ) {
				{
					pattern: RegExp(/(\bcatch\s*\(\s*)/.source + type + `(?=\\s+[a-z_$])`, 'i'),
					lookbehind: true,
					inside: typeInside,
				},
				// x castas models.User and x instanceof models.User
				{
					pattern: RegExp(/(\b(?:castas|instanceof)\s+)/.source + type, 'i'),
					lookbehind: true,
					inside: typeInside,
				},
			],

			// `set{ 1, 2, 3 }` is a set literal. `set` is only a keyword here.
			'set-literal': {
				pattern: /\bset(?=\s*\{)/i,
				alias: 'keyword',
			},

			// Remaining `java:` and `bx:` prefixes as in `import java:java.util.List` or `bx:http url=...`
			'namespace': /\b(?:bx|java)(?=:[a-z_$])/i,

			'function-definition': {
				pattern: RegExp(/(\bfunction\s+)/.source + id + /(?=\s*\()/.source, 'i'),
				lookbehind: true,
				alias: 'function',
			},

			// scope.variable: url.id, session.user, local.x, variables.foo, this.bar, super.init(), static.count
			'scope': [
				{
					pattern: RegExp(`(?<![\\w$.@:])(?:${scopes})(?=[.[]|\\?\\.)`, 'i'),
					alias: 'variable',
				},
				{
					pattern: /(?<![\w$.@:])(?:static(?=[.[]|::)|super(?![\w$])|this(?![\w$]))/i,
					alias: 'variable',
				},
			],

			// Modifiers of functions, properties and variables: public, private, remote, package, static, final, abstract, default, var
			'modifier': {
				pattern:
					/(?<![\w$.@:])(?:abstract|default(?=\s+(?![:{]))|final|package|private|public|remote|required|static(?=\s+(?!\{))|var)(?![\w$])/i,
				alias: 'keyword',
			},

			// Keywords are not highlighted when they are accessed as a member (`foo.default`)
			'keyword': {
				pattern: RegExp(
					/(?<![\w$.])(?:abort|abstract|as|break|case|castas|catch|class|continue|default|do|else|exit|final|finally|for|function|if|import|in|instanceof|interface|new|package|private|public|remote|rethrow|return|static|switch|throw|try|var|while)(?![\w$])/
						.source +
						`|(?<![\\w$.])(?:${weakKeywords})(?![\\w$])(?!(?:[ \\t]*(?:[.,;)=\\[\\]:?]|\\r?\\n(?![ \\t]*[\\w$.-]+[ \\t]*=(?!=)))|[ \\t]+(?:${wordOperators})(?![\\w$])))`,
					'i'
				),
			},
			'boolean': /\b(?:false|true)\b/i,
			'constant': {
				pattern: /(?<![\w$.])null(?![\w$])/i,
			},

			'function': {
				pattern: RegExp(/(?<![\w$])/.source + id + /(?=\s*\()/.source, 'i'),
			},

			'number': [
				// .5, but not the end of a range like 1..5
				{
					pattern: /(?<![.\w$])\.\d+(?:e[+-]?\d+)?\b/i,
				},
				/\b\d+(?:_\d+)*(?:\.\d+(?:_\d+)*)?(?:e[+-]?\d+)?\b/i,
			],

			'operator': [
				// bitwise operators: b|  b&  b^  b~  b<<  b>>  b>>>
				/\bb(?:>>>|<<|>>|[|&^~])/i,
				// word operators
				{
					pattern:
						/(?<![\w$.])(?:and|contain|contains|does|eq|equal|eqv|ge|greater|gt|gte|imp|is|le|less|lt|lte|mod|neq|not|or|than|to|xor)(?![\w$])/i,
				},
				// symbol operators
				/>\.\.<|>\.\.|\.\.<|\.\.|\?:|[!=]==?|<>|[-+*/%&|^]=|[+-]{2}|&&|\|\||=>|->|::|[<>]=?|[-+*/%&^|!~=?]/,
			],

			'punctuation': /\.{3}|[{}[\]();,.:@#]/,
		};
	},
};
