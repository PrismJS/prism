/** @type {import('../types.d.ts').LanguageProto<'matlab'>} */
export default {
	id: 'matlab',
	grammar: {
		'comment': [
			{
				// `%{` and `%}` only start and end a block comment when they are alone on their lines
				pattern: /(^[ \t]*)%\{[ \t]*$[\s\S]*?^[ \t]*%\}(?=[ \t]*$)/m,
				lookbehind: true,
			},
			/%.+/,
		],
		'string': {
			// A quote right after a value, `)`, `]`, `}`, `.` or another quote is a transpose operator
			pattern: /"(?:""|[^"\r\n])*"|(?<![\w)\]}.'])'(?:''|[^'\r\n])*'/,
			greedy: true,
		},
		// FIXME We could handle imaginary numbers as a whole
		'number': /(?:\b\d+(?:\.\d*)?|\B\.\d+)(?:[eE][+-]?\d+)?(?:[ij])?|\b[ij]\b/,
		'keyword':
			/\b(?:NaN|break|case|catch|continue|else|elseif|end|for|function|if|inf|otherwise|parfor|pause|pi|return|switch|try|while)\b/,
		'function': /\b(?!\d)\w+(?=\s*\()/,
		'operator': /\.?[*^\/\\']|[+\-:@]|[<>=~]=?|&&?|\|\|?/,
		'punctuation': /\.{3}|[.,;\[\](){}!]/,
	},
};
