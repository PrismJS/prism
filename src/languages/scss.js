import css from './css.js';

/** @type {import('../types.d.ts').LanguageProto<'scss'>} */
export default {
	id: 'scss',
	base: css,
	grammar () {
		return {
			// An unclosed `/*` runs to the end of the code, but not when a quote or `)` follows it on its line,
			// as in `@import "./components/*.scss";` or `url(/img/*.png)`, where it is inside a string or a URL.
			// A `//` at the start of a URL, as in `url(https://example.com)`, starts no comment either.
			'comment':
				/(?<!\\)(?:\/\*(?:[\s\S]*?\*\/|(?=[^"')\r\n]*(?![^\r\n]))[\s\S]*)|(?<!\burl\((?:https?:)?)\/\/.*)/i,
			'atrule': {
				pattern:
					/(?=@)(?<=(?:^|[{;]|(?<!#\{[^{}]*)\})\s*)@[\w-](?:\([^()]+\)|#\{[^{}]*\}|"(?:\\(?:\r\n|[\s\S])|[^"\\\r\n])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\\r\n])*'|\\(?:[\s\S]|$)|[^;{}\s"'()\\]|\s+(?!\s))*?(?=\s*(?:[;{}]|$))/,
				inside: {
					'rule': /@[\w-]+/,
					$rest: 'scss',
				},
			},
			// url, compassified
			'url': [/(?<=\burl\()[^\s"'()$#]+(?=\))/i, /(?<![-a-z])(?:[-a-z]+-)?url(?=\()/i],
			// CSS selector regex is not appropriate for Sass
			// since there can be lot more things (var, @ directive, nesting..)
			// a selector must start at the end of a property or after a brace (end of other rules or nesting)
			// it can contain some characters that aren't used for defining rules or end of selector, & (parent selector), or interpolated variable
			// the end of a selector is found when there is no rules in it ( {} or {\s}) or if there is a property (because an interpolated var
			// can "pass" as a selector- e.g: proper#{$erty})
			// this one was hard to do, so please be careful if you edit this one :)
			'selector': {
				// `(?=\S)` prevents blank selectors. The lookbehind group takes a `}` only when it closes no `#{…}`.
				// A capture group tokenizes SCSS about 10% faster here than `(?<=…)`.
				pattern:
					/((?:^|[{;]|(?:^|\}|(?:^|[^#])\{)[^{}]*\})\s*)(?=\S)(?:(?!#\{)[^@;{}()\s]|\s+(?!\s)|#\{[^{}]*\}|:[-\w]+\((?:[^()]|\([^()]*\))*\))+(?=\s*\{(?:\}|\s|$|[^}][^:{}]*[:{][^}]))/,
				lookbehind: true,
				inside: {
					'parent': {
						pattern: /&/,
						alias: 'important',
					},
					'placeholder': /%[-\w]+/,
					'variable': /\$[-\w]+|#\{\$[-\w]+\}/,
				},
			},
			'property': {
				pattern: /(?<![-\w$]|#\{\$[-\w]+\})(?:[-\w]|\$[-\w]|#\{\$[-\w]+\})+(?=\s*:)/,
				inside: {
					'variable': /\$[-\w]+|#\{\$[-\w]+\}/,
				},
			},
			$insertBefore: {
				'atrule': {
					'keyword': [
						/@(?:content|debug|each|else(?: if)?|extend|for|forward|function|if|import|include|mixin|return|use|warn|while)\b/i,
						{
							pattern: /( )(?:from|through)(?= )/,
							lookbehind: true,
						},
					],
				},
				'important': {
					// var and interpolated vars
					'variable': /\$[-\w]+|#\{\$[-\w]+\}/,
				},
				'function': {
					'module-modifier': {
						pattern: /\b(?:as|hide|show|with)\b/i,
						alias: 'keyword',
					},
					'placeholder': {
						pattern: /%[-\w]+/,
						alias: 'selector',
					},
					'statement': {
						pattern: /\B!(?:default|optional)\b/i,
						alias: 'keyword',
					},
					'boolean': /\b(?:false|true)\b/,
					'null': {
						pattern: /\bnull\b/,
						alias: 'keyword',
					},
					'operator': {
						pattern: /(\s)(?:[-+*\/%]|[=!]=|<=?|>=?|and|not|or)(?=\s)/,
						lookbehind: true,
					},
				},
			},
		};
	},
};
