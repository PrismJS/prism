/** @type {import('../types.d.ts').LanguageProto<'css'>} */
export default {
	id: 'css',
	optional: 'css-extras',
	grammar ({ getOptionalLanguage }) {
		const string =
			/(?:"(?:\\(?:\r\n|[\s\S])|[^"\\\r\n])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\\r\n])*')/;
		const comment = /\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//.source;
		// a string holding `/*` is left to the pattern below, so `inside` cannot read it as a comment
		const selectorString = string.source.replace(/\[\^(["'])/g, '(?!/\\*)[^$1');
		// no `/*` and no `url(`, so that `url(/img/*.png)` starts no comment
		const selectorPart = `(?:(?!/\\*|\\*/|\\b[uU][rR][lL]\\()[^{};"'\\s\\\\]|\\\\[^;{}]|\\s+(?![\\s{])|${selectorString})`;

		return {
			// An unclosed `/*` runs to the end of the code, but not when a quote or `)` follows it on its line,
			// as in `@import "./components/*.css";` or `url(/img/*.png)`, where it is inside a string or a URL.
			'comment': /\/\*(?:[\s\S]*?\*\/|(?=[^"')\r\n]*(?![^\r\n]))[\s\S]*)/,
			'selector': [
				{
					// with comments between its parts, e.g. `a, /* 1 */ b {`, but not inside `[…]`, where `attribute` would hide them
					pattern: RegExp(
						`(?=[^{}\\s@])(?!/\\*)(?<=(?:^|[{};])(?:\\s|${comment})*)${selectorPart}+(?:${comment}(?![^\\[\\]{};/"']*\\])${selectorPart}*)+(?=\\s*\\{)`
					),
					greedy: true,
					inside: {
						'comment': /\/\*[\s\S]*?\*\//,
						$rest: 'css-selector',
					},
				},
				{
					pattern: RegExp(
						'(?=[^{}\\s@])(?<=(?:^|[{};])\\s*)(?:[^{};"\'\\s\\\\]|\\\\[^;{}]|\\s+(?![\\s{])|' + // before at-rules, so that `a[title="x;@y"]` starts no at-rule inside its string
							string.source +
							')+(?=\\s*\\{)'
					),
					inside: 'css-selector',
				},
			],
			'atrule': {
				pattern: RegExp(
					/(?=@)(?<=(?:^|[{};]|(?<![\\\r])\n|(?<!\\)\r)\s*)@[\w-]/.source + // an escaped line break is not a line start
						'(?:' +
						/[^;{}\s"']|\s+(?!\s)/.source +
						'|' +
						string.source +
						')*?' +
						/(?:;|(?=\s*[{}])|$)/.source
				),
				inside: {
					'selector-function-argument': {
						pattern:
							/(\bselector\s*\(\s*(?![\s)]))(?:[^()\s]|\s+(?![\s)])|\((?:[^()]|\([^()]*\))*\))+(?=\s*\))/,
						lookbehind: true,
						alias: 'selector',
						inside: 'css-selector',
					},
					'rule': /(?<!\\)@[\w-]+/,
					'keyword': {
						pattern: /(^|[^\w-])(?:and|not|only|or)(?![\w-])/,
						lookbehind: true,
					},
					$rest: 'css',
				},
			},
			'url': {
				// https://drafts.csswg.org/css-values-3/#urls
				pattern: RegExp(
					'\\burl\\((?:' +
						string.source +
						'|' +
						/(?:[^\\\r\n()"']|\\[\s\S])*/.source +
						')\\)',
					'i'
				),
				greedy: true,
				inside: {
					'function': /^url/i,
					'punctuation': /^\(|\)$/,
					'string': {
						pattern: RegExp('^' + string.source + '$'),
						alias: 'url',
					},
				},
			},
			'string': {
				pattern: RegExp(/(?=["'])(?<!(?:^|[^\\])(?:\\\\)*\\)/.source + string.source), // `.a\"b` opens no string
				greedy: true,
			},
			'variable': {
				pattern:
					/(^|[^-\w\xA0-\uFFFF])--(?!\s)[-_a-z\xA0-\uFFFF](?:(?!\s)[-\w\xA0-\uFFFF])*/i,
				lookbehind: true,
			},
			'property': {
				pattern:
					/(^|[^-\w\xA0-\uFFFF])(?!\s)[-_a-z\xA0-\uFFFF](?:(?!\s)[-\w\xA0-\uFFFF])*(?=\s*:)/i,
				lookbehind: true,
			},
			'important': /!important\b/i,
			'function': {
				pattern: /(^|[^-a-z0-9])[-a-z0-9]+(?=\()/i,
				lookbehind: true,
			},
			'punctuation': /[(){};:,]/,
			$insertBefore: {
				'function': /** @type {import('../types.d.ts').GrammarTokens} */ (
					getOptionalLanguage('css-extras')
				),
			},
		};
	},
};
