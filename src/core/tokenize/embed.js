import { getTextContent } from '../../core/classes/token.js';
import {
	insertTokens,
	replaceRange,
	splitTokenStream,
	tokenMatches,
} from '../../util/token-stream.js';
import { resolve } from './util.js';

/** The name of the container of the unmatched text in a selector. */
const TEXT = ':text';

/**
 * Tokenizes `text` with `grammar`, then highlights the parts of the result selected by
 * `grammar.$inner` with the inner language, as one whole per selector, and puts the tokens
 * back where the parts were.
 *
 * A selector names *containers*, separated by commas: token names (matching a token's type or
 * alias) and `:text` for the unmatched text at the top level. A container contributes the plain
 * strings directly inside it, in document order (a token whose content is a single string
 * contributes that string). The strings of one selector are concatenated, tokenized with the
 * inner language, and the resulting tokens are put back into the strings' places: tokens that
 * span several strings of the same container stay whole, with the container's other tokens
 * inserted into them; tokens that span different containers are split.
 *
 * With several selectors, this happens once per selector; when two selectors produce different
 * tokens for the same container, that container is left untokenized.
 *
 * Top-level tokens whose type starts with `ignore` count as unmatched text and are dissolved.
 *
 * @param {string} text
 * @param {Grammar} grammar A grammar with `$inner`
 * @param {Prism} prism
 * @returns {TokenStream}
 */
export function embed (text, grammar, prism) {
	// Don't recurse into ourselves
	const { $inner, $tokenize, ...tokens } = grammar;
	void $tokenize;

	const outer = prism.tokenize(text, tokens);
	const { language, select } = normalizeInner($inner);
	const selectors = select.map(parseSelector);

	const inner = /** @type {Grammar | undefined} */ (resolve.call(prism, language));
	if (!inner) {
		return outer;
	}

	// Collect the text of every selector before anything is put back, so all see the pristine tokens
	const documents = selectors.map(selector => {
		const runs = collectRuns(outer, selector);
		const offsets = runs.slice(0, -1).map(run => run.text.length);
		offsets.forEach((length, i) => (offsets[i] = length + (offsets[i - 1] ?? 0)));
		const code = runs.map(run => run.text).join('');
		return {
			runs,
			segments: runs.length ? splitTokenStream(prism.tokenize(code, inner), offsets) : [],
		};
	});

	// Keep a shared container only when every selector that includes it produces the same tokens;
	// otherwise leave it untokenized rather than picking one selector's reading.
	/** @type {Map<TokenStream | Token, { run: Run, segment: TokenStream }>} */
	const chosen = new Map();
	/** @type {Set<TokenStream | Token>} */
	const conflicting = new Set();
	for (const { runs, segments } of documents) {
		for (let i = 0; i < runs.length; i++) {
			const run = runs[i];
			const segment = segments[i];
			if (conflicting.has(run.container)) {
				continue;
			}
			const previous = chosen.get(run.container);
			if (!previous) {
				chosen.set(run.container, { run, segment });
			}
			else if (!sameStream(previous.segment, segment)) {
				chosen.delete(run.container);
				conflicting.add(run.container);
			}
		}
	}

	// Put the tokens back back to front so indices stay valid
	const selected = new Set([...chosen.values()].map(({ run }) => run));
	for (const { runs, segments } of documents.reverse()) {
		for (let i = runs.length - 1; i >= 0; i--) {
			if (selected.has(runs[i])) {
				runs[i].replace(segments[i]);
			}
		}
	}

	return outer;
}

/**
 * Whether two token streams contain the same tokens and text.
 *
 * @param {TokenStream} a
 * @param {TokenStream} b
 * @returns {boolean}
 */
function sameStream (a, b) {
	if (a.length !== b.length) {
		return false;
	}
	for (let i = 0; i < a.length; i++) {
		const left = a[i];
		const right = b[i];
		if (typeof left === 'string' || typeof right === 'string') {
			if (left !== right) {
				return false;
			}
		}
		else if (
			left.type !== right.type ||
			!sameAlias(left.alias, right.alias) ||
			!sameContent(left.content, right.content)
		) {
			return false;
		}
	}
	return true;
}

/**
 * @param {Token['alias']} a
 * @param {Token['alias']} b
 * @returns {boolean}
 */
function sameAlias (a, b) {
	if (a === b) {
		return true;
	}
	if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
		return false;
	}
	return a.every((alias, i) => alias === b[i]);
}

/**
 * @param {Token['content']} a
 * @param {Token['content']} b
 * @returns {boolean}
 */
function sameContent (a, b) {
	if (typeof a === 'string' || typeof b === 'string') {
		return a === b;
	}
	return sameStream(a, b);
}

/**
 * Whether the given `$inner` value is the object form (`{ language, select }`) rather than a
 * grammar reference. A grammar maps token names to patterns, so an object is the object form
 * when it has keys, all of them `language` or `select`, and `select` holds selectors.
 * (A grammar whose *only* token is named `language` is therefore unreachable inline; reference
 * it by id or from a function instead.)
 *
 * @param {unknown} value
 * @returns {value is InnerSpec}
 */
export function isInnerSpec (value) {
	if (typeof value !== 'object' || value === null) {
		return false;
	}

	const { select } = /** @type {InnerSpec} */ (value);
	const keys = Object.keys(value);

	return (
		keys.length > 0 &&
		keys.every(key => key === 'language' || key === 'select') &&
		(select === undefined || [select].flat().every(s => typeof s === 'string'))
	);
}

/**
 * @param {Grammar['$inner']} value
 * @returns {{ language: GrammarRef, select: string[] }}
 */
function normalizeInner (value) {
	if (isInnerSpec(value)) {
		const select = [value.select ?? TEXT].flat();
		if (select.length === 0) {
			throw new Error('The $inner selection is empty.');
		}

		return { language: value.language, select };
	}
	return { language: /** @type {GrammarRef} */ (value), select: [TEXT] };
}

/**
 * @param {string} selector
 * @returns {Selector}
 */
function parseSelector (selector) {
	const names = new Set(
		selector
			.split(',')
			.map(s => s.trim())
			.filter(Boolean)
	);
	const text = names.delete(TEXT);

	if (!text && names.size === 0) {
		throw new Error(`The $inner selector ${JSON.stringify(selector)} names no container.`);
	}

	return { text, names };
}

/**
 * Collects one run per selected container, in document order: its strings, and the tokens
 * between them.
 *
 * @param {TokenStream} stream
 * @param {Selector} selector
 * @returns {Run[]}
 */
function collectRuns (stream, { text, names }) {
	/** @type {Run[]} */
	const runs = [];

	/**
	 * @param {TokenStream} container
	 * @param {boolean} root
	 */
	const collect = (container, root) => {
		let text = '';
		let start = -1;
		let end = -1;
		/** @type {[offset: number, token: Token, index: number][]} */
		const between = [];

		container.forEach((item, i) => {
			if (typeof item === 'string' || (root && item.type.startsWith('ignore'))) {
				start = start === -1 ? i : start;
				end = i;
				text += getTextContent(item);
			}
			else if (start !== -1) {
				between.push([text.length, item, i]);
			}
		});

		if (start !== -1) {
			// Tokens after the last string stay where they are
			const inside = between
				.filter(([, , i]) => i < end)
				.map(([offset, token]) => /** @type {[number, Token]} */ ([offset, token]));
			runs.push({
				container,
				text,
				replace: segment => {
					insertTokens(segment, inside);
					replaceRange(container, start, end - start + 1, segment);
				},
			});
		}
	};

	/**
	 * @param {TokenStream} stream
	 * @param {boolean} root
	 */
	const walk = (stream, root) => {
		if (root && text) {
			collect(stream, true);
		}
		for (const item of stream) {
			// A root `ignore` token is already part of the `:text` run; taking it again would
			// feed its text to the inner language twice
			if (typeof item === 'string' || (root && text && item.type.startsWith('ignore'))) {
				continue;
			}
			if (!tokenMatches(item, names)) {
				if (typeof item.content !== 'string') {
					walk(item.content, false);
				}
			}
			else if (typeof item.content === 'string') {
				const token = item;
				runs.push({
					container: item,
					text: item.content,
					replace: segment => (token.content = segment),
				});
			}
			else {
				collect(item.content, false);
			}
		}
	};

	walk(stream, true);
	return runs;
}

/**
 * @import { Prism } from '../prism.js';
 * @import { Token } from '../classes/token.js';
 * @import { Grammar, GrammarRef, InnerSpec, TokenStream } from '../../types.d.ts';
 */

/**
 * @typedef {object} Selector
 * @property {boolean} text Whether the unmatched text is selected
 * @property {Set<string>} names The selected token names
 */

/**
 * @typedef {object} Run
 * @property {TokenStream | Token} container The container the run belongs to
 * @property {string} text The concatenated strings of the run
 * @property {(segment: TokenStream) => void} replace Puts the tokens of the text back
 */
