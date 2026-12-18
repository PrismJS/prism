import registry from '../registry.js';
import css from './css.js';

/** @type {import('../types.d.ts').LanguageProto<'less'>} */
const Self = {
	id: 'less',
	base: css,
	grammar () {
		/* FIXME :
		 :extend() is not handled specifically : its highlighting is buggy.
		 Mixin usage must be inside a ruleset to be highlighted.
		 At-rules (e.g. import) containing interpolations are buggy.
		 Detached rulesets are highlighted as at-rules.
		 A comment before a mixin usage prevents the latter to be properly highlighted.
		 */

		return {
			// An unclosed `/*` runs to the end of the code, but not when a quote follows it on its line,
			// as in `@import "./components/*.less";`, where it is inside a string.
			'comment': /(?<!\\)(?:\/\*(?:[\s\S]*?\*\/|(?=[^"'\r\n]*(?![^\r\n]))[\s\S]*)|\/\/.*)/,
			'atrule': {
				pattern:
					/(?=@)(?<=(?:^|[{;]|(?<!@\{[\w-]+)\})\s*)@[\w-](?:\((?:[^(){}]|\([^(){}]*\))*\)|[^(){};\s]|\s+(?!\s))*?(?=\s*\{)/,
				inside: {
					'punctuation': /[:()]/,
				},
			},
			// selectors and mixins are considered the same
			'selector': {
				pattern:
					/(?=\S)(?<=(?:^|[{;]|(?<!@\{[\w-]+)\})\s*)(?:@\{[\w-]+\}|[^{};\s@()])(?:@\{[\w-]+\}|\((?:[^(){}]|\([^(){}]*\))*\)|[^(){};@\s]|\s+(?!\s))*?(?=\s*\{)/,
				inside: {
					// mixin parameters
					'variable': /@+[\w-]+/,
				},
			},

			'property': /(?<![-\w]|@\{[\w-]+\})(?:@\{[\w-]+\}|[\w-])+(?:\+_?)?(?=\s*:)/,
			'operator': /[+\-*\/]/,
			$insertBefore: {
				'property': {
					'variable': [
						// Variable declaration (the colon must be consumed!)
						{
							pattern: /@[\w-]+\s*:/,
							inside: {
								'punctuation': /:/,
							},
						},

						// Variable usage
						/@@?[\w-]+/,
					],
					'mixin-usage': {
						pattern: /(?=[.#])(?<=[{;]\s*)[.#](?!\d)[\w-][^{}\r\n]*?(?=[(;])/,
						alias: 'function',
					},
				},
			},
		};
	},
};

export default Self;

registry.add(Self);
