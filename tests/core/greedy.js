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

	it('should correctly rematch tokens', () => {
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
				" '",
				['a', "' '"],
				"'\n",

				['c', '<">'],
				['b', '""'],
				['b', '""'],
			],
		});
	});

	it('should find the same matches when rematching repeats a search', () => {
		// The search for `foo` from 0 finds its match at 7, where the lookbehind group starts.
		// `bar baz` swallows `baz foo`, so rematching searches for `foo` again from 7 and must find the same match
		testTokens({
			grammar: {
				'foo': {
					pattern: /( )foo/,
					lookbehind: true,
					greedy: true,
				},
				'baz-foo': {
					pattern: /baz foo/,
					greedy: true,
				},
				'bar-baz': {
					pattern: /bar baz/,
					greedy: true,
				},
			},
			code: 'bar baz foo',
			expected: [
				['bar-baz', 'bar baz'],
				['foo', 'foo'],
			],
		});
	});

	it('should search again with sticky patterns when rematching', () => {
		// A sticky search from 0 fails without proving there is no ` baz` at 7
		testTokens({
			grammar: {
				'baz': {
					pattern: / baz/y,
					greedy: true,
				},
				'bar': /bar/,
				'foo-bar': {
					pattern: /foo bar/,
					greedy: true,
				},
			},
			code: 'foo bar baz',
			expected: [
				['foo-bar', 'foo bar'],
				['baz', ' baz'],
			],
		});
	});

	it('should start a rematch walk from where the last walk stopped', () => {
		// `foo` takes both `foo` words first, so the walks of `greedy-foo` stop on tokens, which stay in the list.
		// `baz foo` swallows the first `foo`, so rematching walks `greedy-foo` to the second `foo` again and starts where it stopped
		testTokens({
			grammar: {
				'foo': /foo/,
				'greedy-foo': {
					pattern: /foo/,
					greedy: true,
				},
				'baz-foo': {
					pattern: /baz foo/,
					greedy: true,
				},
			},
			code: 'baz foo foo',
			expected: [
				['baz-foo', 'baz foo'],
				['foo', 'foo'],
			],
		});
	});

	it('should not start a walk past the match when tokens share a pattern', () => {
		// Both tokens share one RegExp, so they share its last search.
		// The walk of `foo-after-space` stops at the `foo` token at 4, but the match of `space-foo` starts at 3
		const pattern = /( )foo/g;
		testTokens({
			grammar: {
				'foo': /foo/,
				'foo-after-space': {
					pattern,
					lookbehind: true,
					greedy: true,
				},
				'space-foo': {
					pattern,
					greedy: true,
				},
			},
			code: 'bar foo',
			expected: ['bar', ['space-foo', ' foo']],
		});
	});

	it('should not start a rematch walk from a node that left the list', () => {
		// The last walk of `foo` ends in the node ` foo` at 7, which is then split into ` ` and the `foo` token.
		// `baz foo` swallows the first `foo`, so rematching walks `foo` to 8 again and must not start from the removed node
		testTokens({
			grammar: {
				'foo': {
					pattern: /foo/,
					greedy: true,
				},
				'baz-foo': {
					pattern: /baz foo/,
					greedy: true,
				},
			},
			code: 'baz foo foo',
			expected: [
				['baz-foo', 'baz foo'],
				['foo', 'foo'],
			],
		});
	});

	it('should not tokenize the inside of tokens a greedy match swallows', () => {
		// The first `x` becomes a token before `<x>` swallows it, so only the second `x` needs its inside grammar
		let calls = 0;
		const grammar = {
			'x': {
				pattern: /x/,
				inside: {
					$tokenize: text => {
						calls++;
						return [text];
					},
				},
			},
			't': {
				pattern: /<[^>]*>/,
				greedy: true,
			},
		};

		new Prism().tokenize('<x>x', grammar);

		assert.strictEqual(calls, 1);
	});

	it('should tokenize the inside of tokens found while rematching', () => {
		// `foo` matches only at the start of a string, which `foo` gets once `baz bar` swallows the `bar` token
		testTokens({
			grammar: {
				'foo': {
					pattern: /^foo/,
					inside: {
						'o': /o+/,
					},
				},
				'bar': /bar/,
				'baz-bar': {
					pattern: /baz bar/,
					greedy: true,
				},
			},
			code: 'baz barfoo',
			expected: [
				['baz-bar', 'baz bar'],
				['foo', ['f', ['o', 'oo']]],
			],
		});
	});

	it('should tokenize the inside of tokens when matching aborts', () => {
		// `x` matches the empty string, so the token list outgrows the text and matching aborts early
		testTokens({
			grammar: {
				'x': {
					pattern: /a*/,
					inside: {
						'y': /a/,
					},
				},
			},
			code: 'aab',
			expected: [
				[
					'x',
					[
						['y', 'a'],
						['y', 'a'],
					],
				],
				['x', []],
				['x', []],
				'b',
			],
		});
	});

	it('should always match tokens against the whole text', () => {
		// this is to test for a bug where greedy tokens where matched like non-greedy ones if the token stream ended on
		// a string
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
