/** @type {import('../types.d.ts').LanguageProto<'r'>} */
export default {
	id: 'r',
	grammar () {
		const identBoundaryBefore = /(?<![.\p{L}\p{N}_])/u.source;
		const identBoundaryAfter = /(?![.\p{L}\p{N}_])/u.source;
		const word = (/** @type {RegExp | string} */ re) =>
			RegExp(
				identBoundaryBefore +
					(typeof re === 'string' ? re : re.source) +
					identBoundaryAfter,
				'u'
			);

		return {
			'comment': {
				pattern: /#.*/,
				greedy: true,
			},
			'raw-string': {
				// R 4.0+ raw strings: r"(...)", R'---[...]---', r"{...}", r"|...|" (see RawStringValue in R src/main/gram.y)
				pattern: RegExp(
					identBoundaryBefore +
						/[rR](["'])(-*)(?:\([\s\S]*?\)|\[[\s\S]*?\]|\{[\s\S]*?\}|\|[\s\S]*?\|)\2\1/
							.source,
					'u'
				),
				greedy: true,
				alias: 'string',
			},
			'string': {
				pattern: /(['"])(?:\\[\s\S]|(?!\1)[^\\])*\1/,
				greedy: true,
			},
			'identifier': {
				// Backtick-quoted non-syntactic names: `my-fn`, `if`, `%in%`
				pattern: /`(?:\\[\s\S]|[^\\`])*`/,
				greedy: true,
				inside: {
					'punctuation': /^`|`$/,
				},
			},
			'percent-operator': {
				// Includes user-defined operators
				// and %%, %*%, %/%, %in%, %o%, %x%
				pattern: /%[^%\r\n]*%/,
				greedy: true,
				alias: 'operator',
			},
			'boolean': word(/(?:FALSE|TRUE)/),
			'ellipsis': {
				pattern: word(/\.\.(?:\.|\d+)/),
				alias: 'keyword',
			},
			'number': [
				word(/(?:Inf|NaN)/),
				// Hexadecimal literals (optional hex fraction and binary exponent p/P)
				word(/0[xX](?:[\da-fA-F]+(?:\.[\da-fA-F]*)?|\.[\da-fA-F]+)(?:[pP][+-]?\d+)?[iL]?/),
				// Decimal literals (optional decimal exponent e/E)
				word(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[iL]?/),
			],
			'keyword': [
				word(
					/(?:NA(?:_(?:character|complex|integer|real)_)?|NULL|break|else|for|function|if|in|next|repeat|while)/
				),
				// R 4.1+ shorthand lambda: \(x) x + 1
				/\\(?=\s*\()/,
			],
			'placeholder': {
				// R 4.2+ native pipe placeholder: _
				pattern: word('_'),
				alias: 'keyword',
			},
			// Includes R 4.1+ |> pipe, experimental => pipe-bind (_R_USE_PIPEBIND_), :=, :::, **, and ?
			'operator': /->{0,2}|<(?:=|<?-)?|=[=>]?|[>!]=?|:=|:{1,3}|\|[>|]?|&&?|\*\*?|[+\/^$@~?]/,
			'punctuation': /[(){}\[\],;]/,
		};
	},
};
