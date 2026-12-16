import css from './css.js';

/** @type {import('../types.d.ts').LanguageProto<'scss'>} */
export default {
	id: 'scss',
	base: css,
	grammar () {
		return {
			'comment': {
				pattern: /(^|[^\\])(?:\/\*[\s\S]*?\*\/|\/\/.*)/,
				lookbehind: true,
			},
			'atrule': {
				pattern:
					/((?:^|[{;]|\}(?<!#\{\$[-\w]+\}))\s*)@[\w-](?:\([^()]+\)|#\{\$[-\w]+\}|[^;{}()\s]|\s+(?!\s))*?(?=\s+[{;])/,
				lookbehind: true,
				inside: {
					'rule': /@[\w-]+/,
					$rest: 'scss',
				},
			},
			// url, compassified
			'url': /(?<![-\w])(?:[-a-z]+-)?url(?=\()/i,
			// CSS selector regex is not appropriate for Sass
			// since there can be lot more things (var, @ directive, nesting..)
			// a selector must start at the end of a property or after a brace (end of other rules or nesting)
			// it can contain some characters that aren't used for defining rules or end of selector, & (parent selector), or interpolated variable
			// the end of a selector is found when there is no rules in it ( {} or {\s}) or if there is a property (because an interpolated var
			// can "pass" as a selector- e.g: proper#{$erty})
			// this one was hard to do, so please be careful if you edit this one :)
			'selector': {
				// Initial look-ahead is used to prevent matching of blank selectors
				pattern:
					/((?:^|[{;]|\}(?<!#\{\$[-\w]+\}))\s*)(?=\S)[^@;{}()]?(?:[^@;{}()\s]|\s+(?!\s)|#\{\$[-\w]+\}|:[-\w]+\((?:[^()]|\([^()]*\))*\))+(?=\s*\{(?:\}|\s|[^}][^:{}]*[:{][^}]))/,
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
