import { Token } from '../classes/token.js';
import singleton from '../prism.js';
import { tokenize } from './tokenize.js';
import { resolve, tokenizeByNamedGroups } from './util.js';

/**
 * Matches the patterns of `grammar` against `text`, in order.
 *
 * @this {Prism}
 * @param {string} text
 * @param {GrammarTokens} grammar
 * @returns {TokenStream}
 */
export function _matchGrammar (text, grammar) {
	const prism = this ?? singleton;

	// @ts-ignore
	grammar = resolve.call(prism, grammar);

	/** @type {Matcher[]} */
	const matchers = [];

	for (const token in grammar) {
		const tokenValue = grammar[token];
		if (
			!grammar.hasOwnProperty(token) ||
			token.startsWith('$') ||
			!tokenValue ||
			typeof tokenValue === 'function' // functional tokens (for named groups) are handled in `matchRest`, and we should ignore them in all other cases
		) {
			continue;
		}

		const patterns = Array.isArray(tokenValue) ? tokenValue : [tokenValue];

		for (let j = 0; j < patterns.length; ++j) {
			const grammarToken = toGrammarToken(patterns[j]);
			let { pattern, lookbehind = false, greedy = false, alias, inside } = grammarToken;

			if (greedy && !pattern.global) {
				// Without the global flag, lastIndex won't work
				grammarToken.pattern = pattern = RegExp(pattern.source, pattern.flags + 'g');
			}

			// Field by field, because a spread makes matching slower
			matchers.push({
				token,
				pattern,
				lookbehind,
				greedy,
				alias,
				inside,
				match: undefined,
			});
		}
	}

	/** @type {TokenStream} */
	const tokenList = [];
	matchRest.call(prism, text, tokenList, matchers, 0, 0, text.length);

	return tokenList;
}

/**
 * Matches `matchers[index]` and all later patterns against the text from `pos` to `end`.
 *
 * Later patterns get the text before a match first, because a greedy one can match across the start of that match.
 * Then the match makes no token, and its pattern searches again after the greedy match.
 * So no token has to be removed later. For example, in `'http://a'`, a comment pattern finds `//a'`,
 * but a greedy string pattern gets `'http:` first and matches the whole string.
 *
 * @this {Prism}
 * @param {string} text
 * @param {TokenStream} tokenList
 * @param {Matcher[]} matchers All patterns of the grammar, in order
 * @param {number} index
 * @param {number} pos
 * @param {number} end
 * @returns {number} Where the matched text ends. A greedy match can end past `end`
 */
function matchRest (text, tokenList, matchers, index, pos, end) {
	const prism = this;
	let str = text.slice(pos, end);

	for (; index < matchers.length; index++) {
		const matcher = matchers[index];
		const { token, greedy, alias } = matcher;
		let empty = -1;

		while (true) {
			const match = greedy ? matchGreedy(matcher, pos, text) : matchPattern(matcher, 0, str);
			if (!match) {
				break;
			}

			// A greedy match ran on the whole text, so its index is already absolute.
			// Do not write `start` to `match.index`: `tokenizeByNamedGroups` subtracts that index from `match.indices`
			const start = greedy ? match.index : pos + match.index;

			// A greedy match that starts at `end` or later is not in the text of this call.
			// An empty match repeats right after its own token, so without a stop the loop never ends
			if ((greedy && start >= end) || (!match[0] && start === empty)) {
				break;
			}

			if (start > pos) {
				pos = matchRest.call(prism, text, tokenList, matchers, index + 1, pos, start);
			}

			// If `pos` is past `start`, a greedy match took the start of this match
			if (pos === start) {
				const matchStr = match[0];

				/** @type {TokenStream | string} */
				let content = matchStr;

				// Resolved here, because most patterns find nothing in a short text
				const insideGrammar =
					matcher.inside && (matcher.inside = resolve.call(prism, matcher.inside));
				const byGroups = match.groups ? tokenizeByNamedGroups(match) : null;
				if (byGroups?.some(arg => typeof arg === 'object')) {
					content = byGroups
						.map(arg => {
							let content = typeof arg === 'string' ? arg : arg.content;
							const type = typeof arg === 'string' ? undefined : arg.type;

							if (insideGrammar) {
								let localInsideGrammar = type ? insideGrammar[type] : insideGrammar;

								if (typeof localInsideGrammar === 'function') {
									// Late resolving
									localInsideGrammar = resolve.call(
										prism,
										localInsideGrammar(match.groups)
									);
								}

								if (localInsideGrammar) {
									// @ts-ignore
									content = tokenize.call(prism, content, localInsideGrammar);
								}
							}

							return typeof arg === 'object' && arg.type
								? new Token(arg.type, content)
								: content;
						})
						.flat(); // Flatten tokens like ['foo']
				}
				else if (insideGrammar) {
					// @ts-ignore
					content = tokenize.call(prism, content, insideGrammar);
				}

				const wrapped = new Token(token, content, alias, matchStr);
				tokenList.push(wrapped);

				pos += matchStr.length;
				// To later patterns, this token is not text.
				// A match kept from inside it would make `matchGreedy` search from its last character
				for (let j = index + 1; j < matchers.length; j++) {
					const { match } = matchers[j];
					if (match && match.index < pos) {
						matchers[j].match = undefined;
					}
				}
				if (!matchStr) {
					empty = pos;
					// Otherwise `matchGreedy` returns this match again, the loop stops, and later matches are lost.
					// In HTML, the code in the second element of `<script></script><script>a</script>` is then not highlighted
					matcher.match = undefined;
				}
			}

			if (pos >= end) {
				return pos;
			}
			str = text.slice(pos, end);
		}
	}

	tokenList.push(str);
	return end;
}

/**
 * Finds the first match of a greedy pattern at or after `pos`.
 *
 * The last match is reused while it starts at or after `pos`. This saves a search.
 * A new search can also miss that match when a token already has its lookbehind text:
 * `/(foo)bar/` finds `bar` in `foobar` from 0, but not from 3.
 *
 * If the last match ends before `pos`, it lies in a token of a later pattern. For this pattern, that token is still text,
 * so a lookbehind group can use its last character, such as the closing quote in front of a block comment.
 * `matchRest` drops a match in a token of an earlier pattern: in PHP, the last `|` of the comment `// | a |`
 * must not make a type of the name on the next line.
 *
 * @param {Matcher} matcher
 * @param {number} pos
 * @param {string} text
 */
function matchGreedy (matcher, pos, text) {
	const { pattern } = matcher;
	// A sticky pattern matches only where the search starts, so its last result says nothing about `pos`
	let match = pattern.sticky ? undefined : matcher.match;
	let from = match && match.index + match[0].length < pos ? pos - 1 : pos;

	while (match === undefined || (match && match.index < pos)) {
		// `from` always grows. From inside a surrogate pair, a `u` pattern matches at the start of the pair again and again
		match = matchPattern(matcher, from++, text);
	}

	matcher.match = match;
	return match;
}

/**
 * @param {Matcher} matcher
 * @param {number} pos
 * @param {string} text
 * @returns {RegExpExecArray | null}
 */
function matchPattern (matcher, pos, text) {
	const { pattern, lookbehind } = matcher;
	pattern.lastIndex = pos;
	const match = pattern.exec(text);
	if (match?.groups && pattern.hasIndices === false) {
		// Has named groups, we need to be able to capture their indices
		matcher.pattern = RegExp(pattern.source, pattern.flags + 'd');
		return matchPattern(matcher, pos, text);
	}
	if (match && lookbehind && match[1]) {
		// change the match to remove the text matched by the Prism lookbehind group
		const lookbehindLength = match[1].length;
		match.index += lookbehindLength;
		match[0] = match[0].slice(lookbehindLength);
	}
	return match;
}

/**
 * @param {GrammarToken | RegExpLike} pattern
 * @returns {GrammarToken}
 */
function toGrammarToken (pattern) {
	if (!pattern.pattern) {
		return { pattern };
	}
	else {
		return pattern;
	}
}

/**
 * @typedef {object} Matcher A pattern of the grammar, with the name of its token and its last match
 * @property {string} token
 * @property {RegExp} pattern
 * @property {boolean} lookbehind
 * @property {boolean} greedy
 * @property {GrammarToken['alias']} alias
 * @property {Grammar | Function | string | null | undefined} inside Resolved for the first token
 * @property {RegExpExecArray | null | undefined} match The last match of a greedy pattern, `null` if there are no more, `undefined` if a new search is needed
 */

/**
 * @import { Prism } from '../prism.js';
 * @import { Grammar, GrammarToken, GrammarTokens, TokenStream, RegExpLike } from '../../types.d.ts';
 */
