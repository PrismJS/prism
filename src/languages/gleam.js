/** @type {import('../types.d.ts').LanguageProto<'gleam'>} */
export default {
	id: 'gleam',
	// Based on the Gleam lexer: https://github.com/gleam-lang/gleam/blob/main/compiler-core/src/parse/lexer.rs
	grammar: {
		'doc-comment': {
			pattern: /\/\/\/.*/, // `///` documents the item below, `////` the module
			greedy: true,
			alias: 'comment',
		},
		'comment': {
			pattern: /\/\/.*/,
			greedy: true,
		},
		'string': {
			pattern: /"(?:\\[\s\S]|[^"\\])*"/, // can span multiple lines
			greedy: true,
		},
		'attribute': {
			pattern: /@[a-z_]+/,
			alias: 'attr-name',
		},
		'namespace': {
			// `gleam/string` in `import gleam/string.{inspect}`
			pattern: /(\bimport[ \t]+)[a-z_]\w*(?:\/[a-z_]\w*)*/,
			lookbehind: true,
			inside: {
				'punctuation': /\//,
			},
		},

		// All reserved words, including those with no use yet, such as `macro`
		'keyword':
			/\b(?:as|assert|auto|case|const|delegate|derive|echo|else|fn|if|implement|import|let|macro|opaque|panic|pub|test|todo|type|use)\b/,

		'boolean': /\b(?:False|True)\b/,

		// The types that need no import:
		// https://github.com/gleam-lang/gleam/blob/main/compiler-core/src/type_/prelude.rs
		'builtin': /\b(?:BitArray|Bool|Float|Int|List|Nil|Result|String|UtfCodepoint)\b/,

		'class-name': /\b[A-Z]\w*/, // types and constructors
		'function': [
			{
				// Called without parentheses: `|> string.trim`, `use <- wisp.rescue_crashes`.
				// `(?!\.)` skips a module name, such as `smol` in `|> smol.Text`.
				pattern: /((?:\|>|<-)\s*(?:[a-z_]\w*\.)?)[a-z_]\w*\b(?!\.)/,
				lookbehind: true,
			},
			/\b[a-z_]\w*(?=\s*\()/,
		],

		// The digits after a dot are a tuple index: `x.0.1` holds no float
		'number': /\b(?:0[box][\da-f_]+|(?<=\.)\d+|\d[\d_]*(?:\.[\d_]*(?:e-?[\d_]+)?)?)/i,

		'delimiter': {
			pattern: /<<|>>/, // bit arrays, such as `<<1:size(8)>>`
			alias: 'punctuation',
		},
		'operator': /<>|->|<-|\.\.|&&|\|[|>]?|[!=]=?|[<>]=?\.?|[-+*/]\.?|%/,
		'punctuation': /[{}[\](),.:#]/,
	},
};
