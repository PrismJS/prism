import { getTextContent, Token } from '../core/classes/token.js';
import registry from '../registry.js';
import { withoutTokenize } from '../util/language-util.js';
import javascript from './javascript.js';
import markup from './markup.js';

/**
 * @param {string | Token | TokenStream | undefined} token
 * @returns {string}
 */
function stringifyToken (token) {
	if (!token) {
		return '';
	}
	else {
		return getTextContent(token);
	}
}

/**
 *
 * @param {TokenStream} tokens
 * @returns {void}
 */
function walkTokens (tokens) {
	const openedTags = [];
	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i];
		const isToken = typeof token !== 'string';
		let notTagNorBrace = false;

		if (isToken) {
			const nestedTag = token.content[1];
			if (token.type === 'tag' && typeof nestedTag === 'object') {
				// We found a tag, now find its kind
				// A fragment (`<>`, `</>`) has no name token
				const tagName = nestedTag.type === 'tag' ? stringifyToken(nestedTag) : '';

				const firstChild = token.content[0];
				if (typeof firstChild === 'object' && firstChild.content === '</') {
					// Closing tag
					const index = openedTags.map(tag => tag.tagName).lastIndexOf(tagName);
					if (index !== -1) {
						// Pop the matching opening tag and the tags inside it. The closing tag of one of them
						// can be in a string: `</b><i>` in `<p><b>Don't</b><i>Can't</i></p>`
						openedTags.length = index;
					}
				}
				else {
					const lastChild = token.content[token.content.length - 1];
					if (typeof lastChild === 'object' && lastChild.content === '/>') {
						// Autoclosed tag, ignore
					}
					else {
						// Opening tag
						openedTags.push({
							tagName,
							openedBraces: 0,
						});
					}
				}
			}
			else if (
				openedTags.length > 0 &&
				token.type === 'punctuation' &&
				token.content === '{'
			) {
				// Here we might have entered a JSX context inside a tag
				openedTags[openedTags.length - 1].openedBraces++;
			}
			else if (
				openedTags.length > 0 &&
				openedTags[openedTags.length - 1].openedBraces > 0 &&
				token.type === 'punctuation' &&
				token.content === '}'
			) {
				// Here we might have left a JSX context inside a tag
				openedTags[openedTags.length - 1].openedBraces--;
			}
			else {
				notTagNorBrace = true;
			}
		}
		if (notTagNorBrace || !isToken) {
			if (openedTags.length > 0 && openedTags[openedTags.length - 1].openedBraces === 0) {
				// Here we are inside a tag, and not inside a JSX context.
				// That's plain text: drop any tokens matched.
				let plainText = stringifyToken(token);

				// And merge text with adjacent text
				/** @type {Token | string | undefined} */
				const next = tokens[i + 1];
				if (next && (typeof next === 'string' || next.type === 'plain-text')) {
					plainText += stringifyToken(next);
					tokens.splice(i + 1, 1);
				}
				/** @type {Token | string | undefined} */
				const prev = tokens[i - 1];
				if (prev && (typeof prev === 'string' || prev.type === 'plain-text')) {
					plainText = stringifyToken(prev) + plainText;
					tokens.splice(i - 1, 1);
					i--;
				}

				tokens[i] = new Token('plain-text', plainText, undefined, plainText);
			}
		}

		if (isToken && typeof token.content !== 'string') {
			walkTokens(token.content);
		}
	}
}

/** @type {import('../types.d.ts').LanguageProto<'jsx'>} */
const Self = {
	id: 'jsx',
	base: markup,
	require: javascript,
	grammar ({ languages }) {
		const space = /(?:\s|\/\/.*(?!.)|\/\*(?:[^*]|\*(?!\/))\*\/)/.source;
		const braces = /(?:\{(?:\{(?:\{[^{}]*\}|[^{}])*\}|[^{}])*\})/.source;
		let spread = /(?:\{<S>*\.{3}(?:[^{}]|<BRACES>)*\})/.source;

		/**
		 *
		 * @param {string} source
		 * @param {string} [flags]
		 * @returns {RegExp}
		 */
		function re (source, flags) {
			source = source
				.replace(/<S>/g, () => space)
				.replace(/<BRACES>/g, () => braces)
				.replace(/<SPREAD>/g, () => spread);
			return RegExp(source, flags);
		}

		spread = re(spread).source;

		const { comment, ...js } = /** @type {GrammarTokens} */ (languages.javascript);

		return {
			'comment': comment,
			$insertAfter: { 'entity': js },
			$insert: {
				'spread': {
					pattern: re(/<SPREAD>/.source),
					inside: 'jsx',
					$before: 'tag/string',
				},
				'script': {
					// Allow for two levels of nesting
					pattern: re(/=<BRACES>/.source),
					alias: 'language-javascript',
					inside: {
						'script-punctuation': {
							pattern: /^=(?=\{)/,
							alias: 'punctuation',
						},
						$rest: 'jsx',
					},
					$before: 'tag/special-attr',
				},
			},
			$merge: {
				'tag': {
					pattern: re(
						/<\/?(?:[\w.:-]+(?:<S>+(?:[\w.:$-]+(?:=(?:"(?:\\[\s\S]|[^\\"])*"|'(?:\\[\s\S]|[^\\'])*'|[^\s{'"/>=]+|<BRACES>))?|<SPREAD>))*<S>*\/?)?>/
							.source
					),
					inside: {
						'tag': {
							inside: {
								'class-name': /^[A-Z]\w*(?:\.[A-Z]\w*)*$/,
							},
						},
						'attr-value': {
							pattern:
								/=(?!\{)(?:"(?:\\[\s\S]|[^\\"])*"|'(?:\\[\s\S]|[^\\'])*'|[^\s'">]+)/,
						},
						'comment': comment,
					},
				},
			},
			$tokenize (code, grammar, Prism) {
				const tokens = Prism.tokenize(code, withoutTokenize(grammar));
				walkTokens(tokens);
				return tokens;
			},
		};
	},
};

export default Self;

registry.add(Self);

/**
 * @typedef {import('../types.d.ts').Grammar} Grammar
 * @typedef {import('../types.d.ts').TokenStream} TokenStream
 * @typedef {import('../types.d.ts').GrammarTokens} GrammarTokens
 */
