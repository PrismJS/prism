import prism from '../../global.js';
import { tokenizeStrings } from '../../shared/tokenize-strings.js';

/** @type {import('../../types.d.ts').PluginProto<'autolinker'>} */
const Self = {
	id: 'autolinker',
	effect (Prism) {
		/**
		 * @param {string} chars
		 * @returns {string}
		 */
		function balanced (chars) {
			return String.raw`(?:${chars}|\((?:${chars})*\))`;
		}

		const url = RegExp(
			/\b(?:[a-z]{3,7}:\/\/|tel:)/.source +
				`${balanced(/[\w\-+%~/.:=&!$'*,;@]/.source)}+` +
				`(?:\\?${balanced(/[\w\-+%~/.:=&!$'*,;@?]/.source)}*)?` +
				`(?:#${balanced(/[\w\-+%~/.:=&!$'*,;@?#]/.source)}*)?`
		);
		const email = /\b\S+@[\w.]+[a-z]{2}/;
		// Only a URL or `mailto:` target: `handlers[name](event)` is code
		const mdLink = RegExp(
			String.raw`\[([^\]]+)\]\(((?:[a-z]{3,7}:\/\/|tel:|mailto:)${balanced(/[^\s()]/.source)}+)\)`,
			'i'
		);

		const links = {
			'md-link': mdLink,
			'url-link': url,
			'email-link': email,
		};

		return Prism.hooks.add({
			'after-tokenize': env => {
				tokenizeStrings(env.tokens, code => Prism.tokenize(code, links));
			},
			'wrap': env => {
				if (env.type.endsWith('-link')) {
					let href = env.content;

					if (env.type === 'email-link' && !href.startsWith('mailto:')) {
						href = 'mailto:' + href;
					}
					else if (env.type === 'md-link') {
						const [, text, link] = /** @type {RegExpMatchArray} */ (href.match(mdLink));
						env.content = text;
						href = link;
					}

					env.tag = 'a';
					env.attributes.href = href;

					// Decode only non-ASCII, e.g. `wiki/%D0%9A%D0%BE%D1%82` shows `wiki/Кот`.
					// An ASCII escape like `%20` stays, so a copied URL still works
					env.content = env.content.replace(/(?:%[89a-f][\da-f])+/gi, bytes => {
						try {
							return decodeURIComponent(bytes);
						}
						catch {
							return bytes;
						}
					});
				}
			},
		});
	},
};

export default Self;

prism.pluginRegistry.add(Self);
