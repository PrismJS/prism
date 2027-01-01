import { assert } from 'chai';
import { insert, insertAfter, insertBefore } from '../../src/util/insert.js';

function createGrammar () {
	return {
		'comment': /#.*/,
		'string': /"[^"]*"/,
	};
}

describe('insert', () => {
	it('should insert tokens before an own key', () => {
		const grammar = createGrammar();
		insertBefore(grammar, 'string', { 'number': /\d+/ });

		assert.deepStrictEqual(Object.keys(grammar), ['comment', 'number', 'string']);
	});

	it('should insert tokens after an own key', () => {
		const grammar = createGrammar();
		insertAfter(grammar, 'comment', { 'number': /\d+/ });

		assert.deepStrictEqual(Object.keys(grammar), ['comment', 'number', 'string']);
	});

	it('should throw for a key that is not in the grammar', () => {
		assert.throws(
			() => insertBefore(createGrammar(), 'strng', { 'number': /\d+/ }),
			/"strng" has to be a key of grammar/
		);
	});

	for (const key of ['toString', 'constructor', 'hasOwnProperty', '__proto__']) {
		it(`should throw for the inherited name "${key}"`, () => {
			for (const fn of [insertBefore, insertAfter]) {
				const grammar = createGrammar();
				assert.throws(
					() => fn(grammar, key, { 'number': /\d+/ }),
					`"${key}" has to be a key of grammar.`
				);
				assert.deepStrictEqual(Object.keys(grammar), ['comment', 'string']);
			}

			assert.throws(
				() => insert(createGrammar(), key, { 'number': /\d+/ }, 'before'),
				`"${key}" has to be a key of grammar.`
			);
		});
	}

	it('should accept an own key that is named like an inherited one', () => {
		const grammar = { 'toString': /x/, 'string': /"[^"]*"/ };
		insertAfter(grammar, 'toString', { 'number': /\d+/ });

		assert.deepStrictEqual(Object.keys(grammar), ['toString', 'number', 'string']);
	});
});
