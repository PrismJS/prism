import { LinkedList } from '../linked-list.js';
import singleton from '../prism.js';
import { embed } from './embed.js';
import { _matchGrammar } from './match.js';
import { resolve } from './util.js';

/**
 * This is the heart of Prism, and the most low-level function you can use. It accepts a string of text as input
 * and the language definitions to use, and returns an array with the tokenized code.
 *
 * When the language definition includes nested tokens, the function is called recursively on each of these tokens.
 *
 * This method could be useful in other contexts as well, as a very crude parser.
 *
 * @this {Prism}
 * @param {string} text A string with the code to be highlighted.
 * @param {Grammar} grammar An object containing the tokens to use.
 *
 * Usually a language definition like `Prism.languages.markup`.
 * @param {Grammar} [self] The closest enclosing language grammar.
 * @returns {TokenStream} An array of strings and tokens, a token stream.
 * @example
 * let code = `var foo = 0;`;
 * let tokens = Prism.tokenize(code, Prism.getLanguage('javascript'));
 * tokens.forEach(token => {
 *     if (token instanceof Token && token.type === 'number') {
 *         console.log(`Found numeric literal: ${token.content}`);
 *     }
 * });
 */
export function tokenize (text, grammar, self = grammar) {
	const prism = this ?? singleton;
	const { $tokenize, $inner } = grammar;
	if ($tokenize) {
		return $tokenize(text, grammar, prism);
	}
	if ($inner != null) {
		// Parts of the result are highlighted as the inner language
		return embed(text, grammar, prism, self);
	}

	const resolved = resolve.call(prism, grammar, self);
	if (!resolved) {
		return [text];
	}

	const tokenList = new LinkedList();
	tokenList.addAfter(tokenList.head, text);

	_matchGrammar.call(
		prism,
		text,
		tokenList,
		/** @type {GrammarTokens} */ (resolved.grammar),
		resolved.self,
		tokenList.head,
		0
	);

	return tokenList.toArray();
}

/**
 * @import { TokenStream, Grammar, GrammarTokens } from '../../types.d.ts';
 * @import { Prism } from '../prism.js';
 */
