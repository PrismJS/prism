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
});

/** @import { Grammar } from '../../src/types.d.ts'; */
