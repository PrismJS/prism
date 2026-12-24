import registry from '../registry.js';
import markup from './markup.js';

/** @type {import('../types.d.ts').LanguageProto<'wiki'>} */
const Self = {
	id: 'wiki',
	base: markup,
	grammar ({ base }) {
		const tag = /** @type {import('../types.d.ts').GrammarToken} */ (base['tag']);

		// Templates and magic words can contain templates, e.g. `{{Template1|{{Template2|arg1}}}}`.
		// Every alternative starts differently (a character that is not part of `{{` or `}}`, or `{{`),
		// so the pattern cannot backtrack exponentially. Templates can nest up to 8 levels deep.
		let templateSource = /\{\{(?:(?!\{\{|\}\}).|<self>)+?\}\}/.source;
		for (let i = 0; i < 3; i++) {
			templateSource = templateSource.replace(/<self>/g, () => templateSource);
		}
		templateSource = templateSource.replace(/<self>/g, '[]');

		return {
			'block-comment': {
				pattern: /(^|[^\\])\/\*[\s\S]*?\*\//,
				lookbehind: true,
				alias: 'comment',
			},
			'heading': {
				pattern: /^(=+)[^=\r\n].*?\1/m,
				inside: {
					'punctuation': /^=+|=+$/,
					'important': /.+/,
				},
			},
			'emphasis': {
				// TODO Multi-line
				pattern: /('{2,5}).+?\1/,
				inside: {
					'bold-italic': {
						pattern: /(''''').+?(?=\1)/,
						lookbehind: true,
						alias: ['bold', 'italic'],
					},
					'bold': {
						pattern: /(''')[^'](?:.*?[^'])?(?=\1)/,
						lookbehind: true,
					},
					'italic': {
						pattern: /('')[^'](?:.*?[^'])?(?=\1)/,
						lookbehind: true,
					},
					'punctuation': /^''+|''+$/,
				},
			},
			'hr': {
				pattern: /^-{4,}/m,
				alias: 'punctuation',
			},
			'url': [
				/ISBN +(?:97[89][ -]?)?(?:\d[ -]?){9}[\dx]\b|(?:PMID|RFC) +\d+/i,
				/\[\[.+?\]\]|\[.+?\]/,
			],
			'variable': [
				/__[A-Z]+__/,
				// FIXME Nested structures should be handled
				// {{formatnum:{{#expr:{{{3}}}}}}}
				/\{{3}.+?\}{3}/,
				RegExp(templateSource),
			],
			'symbol': [/^#redirect/im, /~{3,5}/],
			// Handle table attrs:
			// {|
			// ! style="text-align:left;"| Item
			// |}
			'table-tag': {
				pattern: /((?:^|[|!])[|!])[^|\r\n]+\|(?!\|)/m,
				lookbehind: true,
				inside: {
					'table-bar': {
						pattern: /\|$/,
						alias: 'punctuation',
					},
					$rest: tag.inside,
				},
			},
			'punctuation': /^(?:\{\||\|\}|\|-|[*#:;!|])|\|\||!!/m,
			$insert: {
				// Prevent highlighting inside <nowiki>, <source> and <pre> tags
				'nowiki': {
					$before: 'tag',
					pattern: /<(nowiki|pre|source)\b[^>]*>[\s\S]*?<\/\1>/i,
					inside: {
						'tag': {
							pattern: /<(?:nowiki|pre|source)\b[^>]*>|<\/(?:nowiki|pre|source)>/i,
							inside: tag.inside,
						},
					},
				},
			},
		};
	},
};

export default Self;

registry.add(Self);
