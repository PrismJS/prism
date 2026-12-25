import { assert } from 'chai';
import { Prism } from '../../src/core/prism.js';
import { simplify } from '../helper/token-stream-transformer.js';

/**
 * @param {object} options
 * @param {Grammar} options.grammar
 * @param {string} options.code
 * @param {any} options.expected
 */
function testTokens ({ grammar, code, expected }) {
	const instance = new Prism();
	instance.languageRegistry.add({ id: 'test', grammar });

	const simpleTokens = simplify(instance.tokenize(code, grammar));

	assert.deepStrictEqual(simpleTokens, expected);
}

/**
 * Makes `pattern` throw after `max` searches. It also stops a matching loop that would never end.
 * A greedy `pattern` needs the `g` flag. Without it, Prism searches with a copy that has no limit.
 *
 * @param {RegExp} pattern
 */
function limit (pattern, max = 10) {
	const { exec } = pattern;
	pattern.exec = function (str) {
		assert.isAtLeast(--max, 0, `${pattern} searches too often`);
		return exec.call(this, str);
	};
	return pattern;
}

describe('Greedy matching', () => {
	it('should correctly handle tokens with the same name', () => {
		testTokens({
			grammar: {
				'comment': [
					/\/\/.*/,
					{
						pattern: /\/\*[\s\S]*?(?:\*\/|$)/,
						greedy: true,
					},
				],
			},
			code: '// /*\n/* comment */',
			expected: [
				['comment', '// /*'],
				['comment', '/* comment */'],
			],
		});
	});

	it('should support patterns with top-level alternatives that do not contain the lookbehind group', () => {
		testTokens({
			grammar: {
				'a': /'[^']*'/,
				'b': {
					// This pattern has 2 top-level alternatives:  foo  and  (^|[^\\])"[^"]*"
					pattern: /foo|(^|[^\\])"[^"]*"/,
					lookbehind: true,
					greedy: true,
				},
			},
			code: 'foo "bar" \'baz\'',
			expected: [
				['b', 'foo'],
				['b', '"bar"'],
				['a', "'baz'"],
			],
		});
	});

	it('should match the text after a greedy match that cuts an earlier match', () => {
		// `<'>` cuts the match `'> '`, and `<">` cuts `"> "`.
		// The rest of each cut match is still text, so the quotes after it pair up from there
		testTokens({
			grammar: {
				'a': {
					pattern: /'[^'\r\n]*'/,
				},
				'b': {
					pattern: /"[^"\r\n]*"/,
					greedy: true,
				},
				'c': {
					pattern: /<[^>\r\n]*>/,
					greedy: true,
				},
			},
			code: `<'> '' ''\n<"> "" ""`,
			expected: [
				['c', "<'>"],
				['a', "''"],
				['a', "''"],

				['c', '<">'],
				['b', '""'],
				['b', '""'],
			],
		});
	});

	it('should make one token for an empty match', () => {
		// The search after the empty token finds the same empty match again
		testTokens({
			grammar: {
				'x': limit(/(?=b)/),
			},
			code: 'ab',
			expected: ['a', ['x', ''], 'b'],
		});
	});

	it('should make a token right after an empty one', () => {
		// `^b` matches only when the empty token cuts the text before `b`
		testTokens({
			grammar: {
				'x': /^b|(?=b)/,
			},
			code: 'ab',
			expected: ['a', ['x', ''], ['x', 'b']],
		});
	});

	it('should find the next matches after an empty greedy match', () => {
		// The empty `text` after the first `<b>` must not hide the two after it
		testTokens({
			grammar: {
				'text': {
					pattern: /(<b>)[^<]*/,
					lookbehind: true,
					greedy: true,
				},
				'tag': /<b>/,
			},
			code: '<b><b><b>foo',
			expected: [
				['tag', '<b>'],
				['text', ''],
				['tag', '<b>'],
				['text', ''],
				['tag', '<b>'],
				['text', 'foo'],
			],
		});
	});

	it('should keep a match when a token takes its lookbehind text', () => {
		// `bar` is found before `foo` takes the text of its lookbehind group. A new search after `foo` would not find it
		testTokens({
			grammar: {
				'foo': /foo/,
				'bar': {
					pattern: /(foo)bar/,
					lookbehind: true,
					greedy: true,
				},
			},
			code: 'baz foobar',
			expected: ['baz ', ['foo', 'foo'], ['bar', 'bar']],
		});
	});

	it('should not start a match before the search start inside a surrogate pair', () => {
		// `escape` ends inside the pair of 😀. A search with the `u` flag from there starts at the pair
		testTokens({
			grammar: {
				'escape': /\\[\s\S]/,
				'emoji': {
					pattern: limit(/\p{Extended_Pictographic}/gu),
					greedy: true,
				},
			},
			code: '\\😀 😀',
			expected: [['escape', '\\\ud83d'], '\ude00 ', ['emoji', '😀']],
		});
	});

	it('should make an empty string only for an empty text', () => {
		const instance = new Prism();
		const grammar = { 'a': /a/ };

		assert.deepStrictEqual(instance.tokenize('', grammar), ['']);
		assert.lengthOf(instance.tokenize('a', grammar), 1);
	});

	it('should not highlight the inside of a match that a greedy match takes', () => {
		testTokens({
			grammar: {
				'comment': {
					pattern: /\/\/.*/,
					greedy: true,
					inside: () => assert.fail('The string starts first, so there is no comment'),
				},
				'string': {
					pattern: /'[^']*'/,
					greedy: true,
				},
			},
			code: "'http://a'",
			expected: [['string', "'http://a'"]],
		});
	});

	it('should search only once for a greedy pattern that finds nothing', () => {
		// Each `a` splits the text, but the first search already covers all of it
		testTokens({
			grammar: {
				'a': /a/,
				'none': {
					pattern: limit(/none/g, 1),
					greedy: true,
				},
			},
			code: 'bab',
			expected: ['b', ['a', 'a'], 'b'],
		});
	});

	it('should not use the call stack for a pattern that finds nothing', () => {
		// Each `brackets` token has the next one inside.
		// The 200 `none` patterns find nothing there, so they must not add a call each
		const grammar = {
			'none': Array.from({ length: 200 }, () => /none/),
			'brackets': {
				pattern: /(\().*(?=\))/,
				lookbehind: true,
			},
		};
		grammar['brackets'].inside = grammar;

		const code = '('.repeat(100) + ')'.repeat(100);
		assert.doesNotThrow(() => new Prism().tokenize(code, grammar));
	});

	it('should always match tokens against the whole text', () => {
		// `^b` must not match the last `b`, which starts a string but not the text
		testTokens({
			grammar: {
				'a': /a/,
				'b': {
					pattern: /^b/,
					greedy: true,
				},
			},
			code: 'bab',
			expected: [['b', 'b'], ['a', 'a'], 'b'],
		});
	});

	it('should match a token right after a token that contains an earlier match', () => {
		// The lookbehind group of the second comment needs the closing quote of the string
		testTokens({
			grammar: {
				'comment': {
					pattern: /(^|[^\\])\/\*.*?\*\//,
					lookbehind: true,
					greedy: true,
				},
				'string': {
					pattern: /".*?"/,
					greedy: true,
				},
			},
			code: '"/* a */"/* b */',
			expected: [
				['string', '"/* a */"'],
				['comment', '/* b */'],
			],
		});
	});

	it('should not use the end of a token of an earlier pattern as lookbehind text', () => {
		// `bar` matches first, inside the comment. The last `|` of the comment must not make a token of `baz`
		testTokens({
			grammar: {
				'comment': {
					pattern: /#.*/,
					greedy: true,
				},
				'name': {
					pattern: /(\|\s*)\w+/,
					lookbehind: true,
					greedy: true,
				},
			},
			code: 'foo # |bar|\nbaz',
			expected: ['foo ', ['comment', '# |bar|'], '\nbaz'],
		});
	});

	it('should not use a token as lookbehind text of the same pattern', () => {
		testTokens({
			grammar: {
				'a': {
					pattern: /(a)a/,
					lookbehind: true,
					greedy: true,
				},
			},
			code: 'aaa',
			expected: ['a', ['a', 'a'], 'a'],
		});
	});

	it('should search again with a sticky pattern at each string', () => {
		testTokens({
			grammar: {
				'b': /b/,
				'a': {
					pattern: /a/y,
					greedy: true,
				},
			},
			code: 'cba',
			expected: ['c', ['b', 'b'], ['a', 'a']],
		});
	});

	it('should split named groups correctly after an earlier token', () => {
		testTokens({
			grammar: {
				'a': /x/,
				'b': {
					pattern: /<(?<name>\w+)>/,
					greedy: true,
				},
			},
			code: 'x <foo>',
			expected: [
				['a', 'x'],
				['b', ['<', ['name', 'foo'], '>']],
			],
		});
	});

	it('issue3052', () => {
		// If a greedy pattern creates an empty token at the end of the string, then this token should be discarded
		testTokens({
			grammar: {
				'oh-no': {
					pattern: /$/,
					greedy: true,
				},
			},
			code: 'foo',
			expected: ['foo'],
		});
	});
});

/** @import { Grammar } from '../../src/types.d.ts'; */
