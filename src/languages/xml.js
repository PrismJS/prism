import registry from '../registry.js';
import { MARKUP_TAG } from '../shared/languages/patterns.js';

/** @type {import('../types.d.ts').LanguageProto<'xml'>} */
const Self = {
	id: 'xml',
	alias: ['ssml', 'atom', 'rss'],
	grammar () {
		const entity = [
			{
				pattern: /&[\da-z]{1,8};/i,
				alias: 'named-entity',
			},
			/&#x?[\da-f]{1,8};/i,
		];

		return {
			'comment': {
				pattern: /<!--(?:(?!<!--)[\s\S])*?-->/,
				greedy: true,
			},
			'prolog': {
				pattern: /<\?[\s\S]+?\?>/,
				greedy: true,
			},
			'doctype': {
				// https://www.w3.org/TR/xml/#NT-doctypedecl
				pattern:
					/<!DOCTYPE(?:[^<>"'[\]]|"[^"]*"|'[^']*')+(?:\[(?:[^<"'\]]|"[^"]*"|'[^']*'|<(?!!--|!DOCTYPE)|<!--(?:[^-]|-(?!->))*-->)*\]\s*)?>/i,
				greedy: true,
				inside: {
					'internal-subset': {
						pattern: /(^[^\[]*\[)[\s\S]+(?=\]>$)/,
						lookbehind: true,
						greedy: true,
						inside: 'xml',
					},
					'string': {
						pattern: /"[^"]*"|'[^']*'/,
						greedy: true,
					},
					'punctuation': /^<!|>$|[[\]]/,
					'doctype-tag': /^DOCTYPE/i,
					'name': /[^\s<>'"]+/,
				},
			},
			'cdata': {
				pattern: /<!\[CDATA\[[\s\S]*?\]\]>/i,
				greedy: true,
			},
			'tag': {
				// DTD declarations quote literals, not attribute values, e.g. `<!ENTITY copy "&#169;">`.
				pattern: RegExp(MARKUP_TAG.source + '|' + /<!(?:[^<>"']|"[^"]*"|'[^']*')+>/.source),
				greedy: true,
				inside: {
					'tag': {
						pattern: /^(<\/?)[^\s>\/]+/,
						lookbehind: true,
						inside: {
							'namespace': /^[^\s>\/:]+:/,
						},
					},
					'attr-value': {
						pattern: /=\s*(?:"[^"]*"|'[^']*'|[^\s'">=]+(?![^\s>]))|=/,
						inside: {
							'punctuation': [
								{
									pattern: /^=/,
									alias: 'attr-equals',
								},
								{
									pattern: /^(\s*)["']|["']$/,
									lookbehind: true,
								},
							],
							'entity': entity,
						},
					},
					'punctuation': /^<\/?|\/?>$/,
					'string': /"[^"]*"|'[^']*'/,
					'attr-name': {
						pattern: /[^\s>\/]+/,
						inside: {
							'namespace': /^[^\s>\/:]+:/,
						},
					},
				},
			},
			'entity': entity,
		};
	},
	effect (Prism) {
		// Plugin to make entity title show the real entity, idea by Roman Komarov
		return Prism.hooks.add('wrap', env => {
			if (env.type === 'entity') {
				env.attributes['title'] = env.content.replace(/&amp;/, '&');
			}
		});
	},
};

export default Self;

registry.add(Self);
