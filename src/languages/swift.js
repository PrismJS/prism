/** @type {import('../types.d.ts').LanguageProto<'swift'>} */
export default {
	id: 'swift',
	grammar () {
		const attribute = {
			pattern: /@\w+/,
			alias: 'atrule',
		};
		const keyword =
			/\b(?:Any|Protocol|Self|Type|actor|as|assignment|associatedtype|associativity|async|await|break|case|catch|class|continue|convenience|default|defer|deinit|didSet|do|dynamic|else|enum|extension|fallthrough|fileprivate|final|for|func|get|guard|higherThan|if|import|in|indirect|infix|init|inout|internal|is|isolated|lazy|left|let|lowerThan|mutating|none|nonisolated|nonmutating|open|operator|optional|override|postfix|precedencegroup|prefix|private|protocol|public|repeat|required|rethrows|return|right|safe|self|set|some|static|struct|subscript|super|switch|throw|throws|try|typealias|unowned|unsafe|var|weak|where|while|willSet)\b/;
		const omit = {
			pattern: /\b_\b/,
			alias: 'keyword',
		};
		const number =
			/\b(?:0x[a-f\d_]+(?:(?:\.[a-f\d_]+)?p[+-]?\d[\d_]*)?|0b[01_]+|0o[0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:e[+-]?\d[\d_]*)?)\b/i;
		// A class name starts with an optional underscore prefix, then an upper-case letter.
		// It must be either 1 letter long or contain a lower-case letter.
		const className = /\b_*[A-Z](?:[A-Z_\d]*[a-z]\w*)?\b/;
		const constant = /\b(?:[A-Z_]{2,}|k[A-Z][A-Za-z_]+)\b/;

		// Type arguments can nest angle, round (tuples/functions), and square (array/dictionary)
		// brackets, and `->` in function types must not close the enclosing angle brackets.
		let typeArguments = /[\w\s,.:?!@]|->|&(?!&)|~(?=[A-Za-z_])/.source;
		for (let i = 0; i < 3; i++) {
			typeArguments =
				/[\w\s,.:?!@]|->|&(?!&)|~(?=[A-Za-z_])|<(?:<self>)+>|\((?:<self>)*\)|\[(?:<self>)+\]/
					.source.replace(/<self>/g, () => typeArguments);
		}

		return {
			'comment': {
				// Nested comments are supported up to 2 levels
				pattern:
					/(?<![\\:])(?:\/\/.*|\/\*(?:[^/*]|\/(?!\*)|\*(?!\/)|\/\*(?:[^*]|\*(?!\/))*\*\/)*\*\/)/,
				greedy: true,
			},
			'string-literal': [
				// https://docs.swift.org/swift-book/LanguageGuide/StringsAndCharacters.html
				{
					pattern: RegExp(
						/(?<!["#])/.source +
							'(?:' +
							// single-line string
							/"(?:\\(?:\((?:[^()]|\([^()]*\))*\)|\r\n|[^(])|[^\\\r\n"])*"/.source +
							'|' +
							// multi-line string
							/"""(?:\\(?:\((?:[^()]|\([^()]*\))*\)|[^(])|[^\\"]|"(?!""))*"""/
								.source +
							')' +
							/(?!["#])/.source
					),
					greedy: true,
					inside: {
						'interpolation': {
							pattern: /(\\\()(?:[^()]|\([^()]*\))*(?=\))/,
							lookbehind: true,
							inside: 'swift',
						},
						'interpolation-punctuation': {
							pattern: /^\)|\\\($/,
							alias: 'punctuation',
						},
						'punctuation': /\\(?=[\r\n])/,
						'string': /[\s\S]+/,
					},
				},
				{
					pattern: RegExp(
						/(?<!["#])(#+)/.source +
							'(?:' +
							// single-line string
							/"(?:\\(?:#+\((?:[^()]|\([^()]*\))*\)|\r\n|[^#])|[^\\\r\n])*?"/
								.source +
							'|' +
							// multi-line string
							/"""(?:\\(?:#+\((?:[^()]|\([^()]*\))*\)|[^#])|[^\\])*?"""/.source +
							')' +
							'\\1'
					),
					greedy: true,
					inside: {
						'interpolation': {
							pattern: /(\\#+\()(?:[^()]|\([^()]*\))*(?=\))/,
							lookbehind: true,
							inside: 'swift',
						},
						'interpolation-punctuation': {
							pattern: /^\)|\\#+\($/,
							alias: 'punctuation',
						},
						'string': /[\s\S]+/,
					},
				},
			],

			'directive': {
				// directives with conditions
				pattern: RegExp(
					/#/.source +
						'(?:' +
						(/(?:elseif|if)\b/.source +
							'(?:[ \t]*' +
							// This regex is a little complex. It's equivalent to this:
							//   (?:![ \t]*)?(?:\b\w+\b(?:[ \t]*<round>)?|<round>)(?:[ \t]*(?:&&|\|\|))?
							// where <round> is a general parentheses expression.
							/(?:![ \t]*)?(?:\b\w+\b(?:[ \t]*\((?:[^()]|\([^()]*\))*\))?|\((?:[^()]|\([^()]*\))*\))(?:[ \t]*(?:&&|\|\|))?/
								.source +
							')+') +
						'|' +
						/(?:else|endif)\b/.source +
						')'
				),
				alias: 'property',
				inside: {
					'directive-name': /^#\w+/,
					'boolean': /\b(?:false|true)\b/,
					'number': /\b\d+(?:\.\d+)*\b/,
					'operator': /!|&&|\|\||[<>]=?/,
					'punctuation': /[(),]/,
				},
			},
			'literal': {
				pattern:
					/#(?:colorLiteral|column|dsohandle|file(?:ID|Literal|Path)?|function|imageLiteral|line)\b/,
				alias: 'constant',
			},
			'other-directive': {
				pattern: /#\w+\b/,
				alias: 'property',
			},

			'generics': {
				// `<` must touch an identifier so spaced comparisons (`a < b`) stay operators
				pattern: RegExp(
					/(\b[A-Za-z_]\w*)<(?=\s*[\w(\[@~])(?:<self>)+>(?![\w>=])/.source.replace(
						/<self>/g,
						() => typeArguments
					)
				),
				lookbehind: true,
				inside: {
					'attribute': attribute,
					'keyword': keyword,
					'omit': omit,
					'number': number,
					'class-name': className,
					'constant': constant,
					'operator': /->|\.\.\.|[&?!~]/,
					'punctuation': /[<>()[\],.:]/,
				},
			},

			'attribute': attribute,

			'function-definition': {
				pattern: /(\bfunc\s+)\w+/,
				lookbehind: true,
				alias: 'function',
			},
			'label': {
				// https://docs.swift.org/swift-book/LanguageGuide/ControlFlow.html#ID141
				pattern: /\b(break|continue)\s+\w+|\b[a-zA-Z_]\w*(?=\s*:\s*(?:for|repeat|while)\b)/,
				lookbehind: true,
				alias: 'important',
			},

			'keyword': keyword,
			'boolean': /\b(?:false|true)\b/,
			'nil': {
				pattern: /\bnil\b/,
				alias: 'constant',
			},

			'short-argument': /\$\d+\b/,
			'omit': omit,
			'number': number,

			'class-name': className,
			'function': /\b[a-z_]\w*(?=\s*\()/i,
			'constant': constant,

			// Operators are generic in Swift. Developers can even create new operators (e.g. +++).
			// https://docs.swift.org/swift-book/ReferenceManual/zzSummaryOfTheGrammar.html#ID481
			// This regex only supports ASCII operators.
			'operator': /[-+*/%=!<>&|^~?]+|\.[.\-+*/%=!<>&|^~?]+/,
			'punctuation': /[{}[\]();,.:\\]/,
		};
	},
};
