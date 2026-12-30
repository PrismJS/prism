import { assert } from 'chai';
import { Prism } from '../../src/core/prism.js';

describe('Functions in `inside`', () => {
	it('should run once, and only for a pattern that matches', () => {
		let calls = 0;
		const grammar = {
			'a': {
				pattern: /<\w+>/,
				inside: () => {
					calls++;
					return { 'name': /\w+/ };
				},
			},
			'b': {
				pattern: /\[\w+\]/,
				inside: () => assert.fail('There is no match'),
			},
		};

		new Prism().tokenize('<x><y>', grammar);

		assert.strictEqual(calls, 1);
	});
});
