/** @type {import('../types.d.ts').LanguageProto<'prolog'>} */
export default {
	id: 'prolog',
	grammar: {
		// Syntax depends on the implementation
		'comment': {
			pattern: /\/\*[\s\S]*?\*\/|%.*/,
			greedy: true,
		},
		// Depending on the implementation, strings may allow escaped newlines and quote-escape
		'string': {
			pattern: /(["'])(?:\1\1|\\(?:\r\n|[\s\S])|(?!\1)[^\\\r\n])*\1(?!\1)/,
			greedy: true,
		},
		'builtin': /\b(?:fx|fy|xf[xy]?|yfx?)\b/,
		// FIXME: Should we list all null-ary predicates (not followed by a parenthesis) like halt, trace, etc.?
		'function': /\b[a-z]\w*(?:(?=\()|\/\d+)/,
		'number': [
			{
				// Character codes (ISO/IEC 13211-1, 6.4.4), e.g. `0'a`, `0'\n`, `0'\x41\`, `0'''`
				// Greedy because the character can be a quote or start a comment, e.g. `0'"`, `0'%`
				pattern: /(^|[^\w.])0'(?:\\(?:x[\da-f]+\\|[0-7]+\\|.)|''|[^\\\r\n])/i,
				lookbehind: true,
				greedy: true,
			},
			/\b\d+(?:\.\d*)?/,
		],
		// Custom operators are allowed
		'operator': /[:\\=><\-?*@\/;+^|!$.]+|\b(?:is|mod|not|xor)\b/,
		'punctuation': /[(){}\[\],]/,
	},
};
