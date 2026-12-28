/** @type {import('../types.d.ts').LanguageProto<'perl'>} */
export default {
	id: 'perl',
	grammar () {
		// Quote-like operator names are plain names, not operators, in
		// `$s`, `$#m`, `&y`, `$o->y`, `sub qr`, `s => 1`, `$h{m}` and `tr_x`
		const notName = /(?<![$@%*]#?|(?<!&)&|->|\bsub\s+)\b/.source;
		const opEnd = /(?!\w|\s*(?:=>|\}))\s*/.source;

		// Pairs of the same bracket can nest, `q{a {b} c}`. This supports 4 levels of nesting
		const nested = (/** @type {string} */ open, /** @type {string} */ close) => {
			const char = `[^${open}${close}\\\\]|\\\\[\\s\\S]`;
			let pattern = `${open}(?:${char})*${close}`;
			for (let i = 0; i < 4; i++) {
				pattern = `${open}(?:${char}|${pattern})*${close}`;
			}
			return pattern;
		};
		const brackets = `(?:${[
			nested('\\(', '\\)'),
			nested('\\{', '\\}'),
			nested('\\[', '\\]'),
			nested('<', '>'),
		].join('|')})`;

		const code = {
			'comment': [
				{
					// POD
					pattern: /(^\s*)=\w[\s\S]*?=cut.*/m,
					lookbehind: true,
					greedy: true,
				},
				{
					pattern: /(?<![\\$])#.*/,
					greedy: true,
				},
			],
			'string': [
				{
					pattern: RegExp(
						notName +
							/(?:q|qq|qw|qx)/.source +
							opEnd +
							'(?:' +
							[
								// q/.../
								/([^a-zA-Z0-9\s{(\[<])(?:(?!\1)[^\\]|\\[\s\S])*\1/.source,

								// q a...a
								// @ts-expect-error TS(2532): Ignore the non-existent capturing group error.
								/([a-zA-Z0-9])(?:(?!\2)[^\\]|\\[\s\S])*\2/.source, // eslint-disable-line regexp/strict

								// q(...)
								// q{...}
								// q[...]
								// q<...>
								brackets,
							].join('|') +
							')'
					),
					greedy: true,
				},

				// "...", `...`
				{
					pattern: /("|`)(?:(?!\1)[^\\]|\\[\s\S])*\1/,
					greedy: true,
				},

				// '...'
				// FIXME Multi-line single-quoted strings are not supported as they would break variables containing '
				{
					pattern: /'(?:[^'\\\r\n]|\\.)*'/,
					greedy: true,
				},
			],
			'regex': [
				{
					pattern: RegExp(
						notName +
							/(?:m|qr)/.source +
							opEnd +
							'(?:' +
							[
								// m/.../
								/([^a-zA-Z0-9\s{(\[<])(?:(?!\1)[^\\]|\\[\s\S])*\1/.source,

								// m a...a
								// @ts-expect-error TS(2532): Ignore the non-existent capturing group error.
								/([a-zA-Z0-9])(?:(?!\2)[^\\]|\\[\s\S])*\2/.source, // eslint-disable-line regexp/strict

								// m(...)
								// m{...}
								// m[...]
								// m<...>
								brackets,
							].join('|') +
							')' +
							/[msixpodualngc]*/.source
					),
					greedy: true,
				},

				// The lookbehinds prevent -s from breaking
				{
					pattern: RegExp(
						/(?<!-)/.source +
							notName +
							/(?:s|tr|y)/.source +
							opEnd +
							'(?:' +
							[
								// s/.../.../
								/([^a-zA-Z0-9\s{([<])(?:(?!\1)[^\\]|\\[\s\S])*\1(?:(?!\1)[^\\]|\\[\s\S])*\1/
									.source,

								// s a...a...a
								// @ts-expect-error TS(2532): Ignore the non-existent capturing group error.
								/([a-zA-Z0-9])(?:(?!\2)[^\\]|\\[\s\S])*\2(?:(?!\2)[^\\]|\\[\s\S])*\2/ // eslint-disable-line regexp/strict
									.source,

								// s(...)(...)
								// s{...}{...}
								// s[...][...]
								// s<...><...>
								// s(...)[...]
								brackets + /\s*/.source + brackets,
							].join('|') +
							')' +
							/[msixpodualngcer]*/.source
					),
					greedy: true,
				},

				// /.../
				// The look-ahead tries to prevent two divisions on
				// the same line from being highlighted as regex.
				// This does not support multi-line regex.
				{
					pattern:
						/\/(?:[^\/\\\r\n]|\\.)*\/[msixpodualngc]*(?=\s*(?:$|[\r\n,.;})&|\-+*~<>!?^]|(?:and|cmp|eq|ge|gt|le|lt|ne|not|or|x|xor)\b))/,
					greedy: true,
				},
			],

			// FIXME Not sure about the handling of ::, ', and #
			'variable': [
				// ${^POSTMATCH}
				/[&*$@%]\{\^[A-Z]+\}/,
				// $^V
				/[&*$@%]\^[A-Z_]/,
				// ${...}
				/[&*$@%]#?(?=\{)/,
				// $foo
				/[&*$@%]#?(?:(?:::)*'?(?!\d)[\w$]+(?![\w$]))+(?:::)*/,
				// $1
				/[&*$@%]\d+/,
				// $_, @_, %!
				// The negative lookahead prevents from breaking the %= operator
				/(?!%=)[$@%][!"#$%&'()*+,\-.\/:;<=>?@[\\\]^_`{|}~]/,
			],
			'filehandle': {
				// <>, <FOO>, _
				pattern: /<(?![<=])\S*?>|\b_\b/,
				alias: 'symbol',
			},
			'v-string': {
				// v1.2, 1.2.3
				pattern: /v\d+(?:\.\d+)*|\d+(?:\.\d+){2,}/,
				alias: 'string',
			},
			'function': {
				pattern: /(\bsub[ \t]+)\w+/,
				lookbehind: true,
			},
			'keyword':
				/\b(?:any|break|continue|default|delete|die|do|else|elsif|eval|for|foreach|given|goto|if|last|local|my|next|our|package|print|redo|require|return|say|state|sub|switch|undef|unless|until|use|when|while)\b/,
			'number':
				/\b(?:0x[\dA-Fa-f](?:_?[\dA-Fa-f])*|0b[01](?:_?[01])*|(?:(?:\d(?:_?\d)*)?\.)?\d(?:_?\d)*(?:[Ee][+-]?\d+)?)\b/,
			'operator':
				/-[rwxoRWXOezsfdlpSbctugkTBMAC]\b|\+[+=]?|-[-=>]?|\*\*?=?|\/\/?=?|=[=~>]?|~[~=]?|\|\|?=?|&&?=?|<(?:=>?|<=?)?|>>?=?|![~=]?|[%^]=?|\.(?:=|\.\.?)?|[\\?]|\bx(?:=|\b)|\b(?:and|cmp|eq|ge|gt|le|lt|ne|not|or|xor)\b/,
			'punctuation': /[{}[\];(),:]/,
		};

		return {
			// <<END, <<"END", <<'END', <<`END`, <<\END or <<~END, the rest of its line, the lines after it, and the END line.
			// `(?<=["'`])` takes the quoted branch only after a quote, so a bare `<<` never gets an empty terminator.
			// `(?!\1)` always fails when `\1` (the `~`) is empty, so only <<~ allows an indented END line.
			'heredoc': {
				pattern:
					/<<(~?)(?:[\t ]*(?=["'`])|\\?)(["'`]?)((?<=["'`])(?:(?!\2).)*|[A-Za-z_]\w*\b)\2[\s\S]*?(?:\r?\n|\r(?!\n))(?:(?!\1)[\t ]*)?\3(?![^\r\n])/,
				greedy: true,
				inside: {
					'heredoc-string': {
						pattern: /(?<=\n|\r(?!\n))[\s\S]+/,
						greedy: true,
						alias: 'string',
					},
					// The rest of the line with the marker is code, e.g. `print <<END, "more";`
					// `$rest: 'perl'` would bring in `heredoc` too, which matches its own text again and recurses forever
					...code,
				},
			},
			...code,
		};
	},
};
