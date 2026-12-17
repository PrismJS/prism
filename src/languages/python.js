// `\b` treats non-ASCII letters as word boundaries, so without this `forêt` would contain the keyword `for`.
// Outside strings and comments, a non-ASCII character in Python is either whitespace or part of a name.
const notInName = /(?![^\x00-\x7F\s])(?<![^\x00-\x7F\s]\w+)/.source;

// Parts of an f-string interpolation whose colons, such as the one in a slice, do not start a format specifier.
const string = /'(?:[^'\\]|\\[\s\S])*'|"(?:[^"\\]|\\[\s\S])*"/.source;
let brackets = /[^\s\S]/.source;
for (let i = 0; i < 3; i++) {
	// Square brackets nest; this supports 3 levels.
	brackets = `\\[(?:[^[\\]'"]|${string}|${brackets})*\\]`;
}

/** @type {import('../types.d.ts').LanguageProto<'python'>} */
export default {
	id: 'python',
	alias: 'py',
	grammar: {
		'comment': {
			pattern: /(^|[^\\])#.*/,
			lookbehind: true,
			greedy: true,
		},
		'string-interpolation': {
			pattern:
				/\b(?:[ft]|[ft]r|r[ft])(?:("""|''')[\s\S]*?\1|("|')(?:\\(?:\r\n|[\s\S])|(?!\2)[^\\\r\n])*\2)/i,
			greedy: true,
			inside: {
				'interpolation': {
					// "{" <expression> <optional "!s", "!r", or "!a"> <optional ":" format specifier> "}"
					pattern:
						/((?:^|[^{])(?:\{\{)*)\{(?!\{)(?:[^{}]|\{(?!\{)(?:[^{}]|\{(?!\{)(?:[^{}])+\})+\})+\}/,
					lookbehind: true,
					inside: {
						'format-spec': {
							// Look for the colon from the start, skipping each string and each bracketed group as a whole.
							pattern: RegExp(
								`^((?:[^[\\]'"]|${string}|${brackets})*:)[^:(){}]+(?=\\}$)`
							),
							lookbehind: true,
						},
						'conversion-option': {
							pattern: /![sra](?=[:}]$)/,
							alias: 'punctuation',
						},
						$rest: 'python',
					},
				},
				'string': /[\s\S]+/,
			},
		},
		'triple-quoted-string': {
			pattern: /(?:[rub]|br|rb)?("""|''')[\s\S]*?\1/i,
			greedy: true,
			alias: 'string',
		},
		'string': {
			pattern: /(?:[rub]|br|rb)?("|')(?:\\(?:\r\n|[\s\S])|(?!\1)[^\\\r\n])*\1/i,
			greedy: true,
		},
		'function': {
			pattern: /((?:^|\s)def[ \t]+)[\p{XID_Start}_]\p{XID_Continue}*(?=\s*\()/gu,
			lookbehind: true,
		},
		'class-name': {
			pattern: /(\bclass\s+)[\p{XID_Start}_]\p{XID_Continue}*/u,
			lookbehind: true,
		},
		'decorator': {
			pattern:
				/(?<=^[\t ]*)@[\p{XID_Start}_]\p{XID_Continue}*(?:\.[\p{XID_Start}_]\p{XID_Continue}*)*/mu,
			alias: ['annotation', 'punctuation'],
			inside: {
				'punctuation': /\./,
			},
		},
		'keyword': RegExp(
			/\b(?:_(?=\s*:)|and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|exec|finally|for|from|global|if|import|in|is|lambda|lazy|match|nonlocal|not|or|pass|print|raise|return|try|while|with|yield)\b/
				.source + notInName
		),
		'builtin': RegExp(
			/\b(?:__import__|abs|all|any|apply|ascii|basestring|bin|bool|buffer|bytearray|bytes|callable|chr|classmethod|cmp|coerce|compile|complex|delattr|dict|dir|divmod|enumerate|eval|execfile|file|filter|float|format|frozenset|getattr|globals|hasattr|hash|help|hex|id|input|int|intern|isinstance|issubclass|iter|len|list|locals|long|map|max|memoryview|min|next|object|oct|open|ord|pow|property|range|raw_input|reduce|reload|repr|reversed|round|set|setattr|slice|sorted|staticmethod|str|sum|super|tuple|type|unichr|unicode|vars|xrange|zip)\b/
				.source + notInName
		),
		'boolean': RegExp(/\b(?:False|None|True)\b/.source + notInName),
		'number': RegExp(
			/(?:\b0(?:b(?:_?[01])+|o(?:_?[0-7])+|x(?:_?[a-f0-9])+)\b|(?:\b\d+(?:_\d+)*(?:\.(?:\d+(?:_\d+)*)?)?|\B\.\d+(?:_\d+)*)(?:e[+-]?\d+(?:_\d+)*)?j?(?!\w))/
				.source + notInName,
			'i'
		),
		'operator': /[-+%=@]=?|!=|:=|\*\*?=?|\/\/?=?|<[<=>]?|>[=>]?|[&|^~]/,
		'punctuation': /[{}[\];(),.:]/,
	},
};
