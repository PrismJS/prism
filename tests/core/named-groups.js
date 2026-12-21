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

describe('Named groups', () => {
	it('should skip groups that did not take part in the match', () => {
		testTokens({
			grammar: {
				'a': /(?:(?<x>x)|(?<y>y))!/,
			},
			code: 'y!',
			expected: [['a', [['y', 'y'], '!']]],
		});
	});

	it('should create a token for a group that spans the whole match', () => {
		testTokens({
			grammar: {
				'a': /(?<word>\d+)/,
			},
			code: '42',
			expected: [['a', [['word', '42']]]],
		});
	});

	it('should keep nested groups inside the outer group', () => {
		testTokens({
			grammar: {
				'a': /(?<outer>x(?<inner>y)z)!/,
			},
			code: 'xyz!',
			expected: [['a', [['outer', 'xyz'], '!']]],
		});
	});

	it('should not create tokens for groups outside the match', () => {
		testTokens({
			grammar: {
				'a': {
					pattern: /(?<pre>=)<\w+>(?=(?<post>;))/,
					lookbehind: true,
				},
			},
			code: '=<b>;',
			expected: ['=', ['a', '<b>'], ';'],
		});
	});

	it('should not create tokens for empty groups', () => {
		testTokens({
			grammar: {
				'a': /(?<mods>-*)(?<name>\w+)!/,
			},
			code: 'ab!',
			expected: [['a', [['name', 'ab'], '!']]],
		});
	});

	it('should pass the named groups to a function in `inside`', () => {
		testTokens({
			grammar: {
				'block': {
					pattern: /(?<lang>\w+)\{(?<code>\w+)\}/,
					inside: {
						'code': (/** @type {Record<string, string>} */ { lang }) => ({
							[lang]: /\w+/,
						}),
					},
				},
			},
			code: 'css{a}',
			expected: [['block', [['lang', 'css'], '{', ['code', [['css', 'a']]], '}']]],
		});
	});

	it('should keep the flags of the pattern', () => {
		testTokens({
			grammar: {
				'a': /<(?<name>[a-z]+)>/i,
			},
			code: '<B>',
			expected: [['a', ['<', ['name', 'B'], '>']]],
		});
	});
});

/** @import { Grammar } from '../../src/types.d.ts'; */
