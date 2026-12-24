import registry from '../registry.js';
import css from './css.js';

/** @type {import('../types.d.ts').LanguageProto<'sass'>} */
const Self = {
	id: 'sass',
	base: css,
	grammar ({ base }) {
		const variable = /\$[-\w]+|#\{\$[-\w]+\}/;
		const operator = [
			/[+*\/%]|[=!]=|<=?|>=?|\b(?:and|not|or)\b/,
			{
				pattern: /(\s)-(?=\s)/,
				lookbehind: true,
			},
		];

		return {
			// Sass comments don't need to be closed, only indented
			'comment': {
				pattern: /^([ \t]*)\/[\/*].*(?:(?:\r?\n|\r)\1[ \t].+)*/m,
				lookbehind: true,
				greedy: true,
			},
			$insert: {
				// We want to consume the whole line
				'atrule-line': {
					$before: 'atrule',
					// Includes support for = and + shortcuts
					pattern: /^(?:[ \t]*)[@+=].+/m,
					greedy: true,
					inside: {
						'atrule': /(?:@[\w-]+|[+=])/,
					},
				},
				// We want to consume the whole line
				'variable-line': {
					$before: 'property',
					pattern: /^[ \t]*\$.+/m,
					greedy: true,
					inside: {
						'punctuation': /:/,
						'variable': variable,
						'operator': operator,
					},
				},
				// We want to consume the whole line
				'property-line': {
					$before: 'property',
					pattern: /^[ \t]*(?:[^:\s]+ *:.*|:[^:\s].*)/m,
					greedy: true,
					inside: {
						'property': [
							{
								pattern: /(^|[:\s])[^:\s]+(?=\s*:)/, // the lookbehind avoids rescanning a long run, e.g. a data URI
								lookbehind: true,
							},
							{
								pattern: /(:)[^:\s]+/,
								lookbehind: true,
							},
						],
						'punctuation': /:/,
						'variable': variable,
						'operator': operator,
						'important': base.important,
					},
				},
				// Now that whole lines for other patterns are consumed,
				// what's left should be selectors
				'selector': {
					$before: 'punctuation',
					pattern:
						/^([ \t]*)\S(?:,[^,\r\n]+|[^,\r\n]*)(?:,[^,\r\n]+)*(?:,(?:\r?\n|\r)\1[ \t]+\S(?:,[^,\r\n]+|[^,\r\n]*)(?:,[^,\r\n]+)*)*/m,
					lookbehind: true,
					greedy: true,
				},
			},
			$delete: ['atrule', 'property', 'important'],
		};
	},
};

export default Self;

registry.add(Self);
