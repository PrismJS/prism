import { assert } from 'chai';
import { Prism } from '../../src/core/prism.js';
import { resolve } from '../../src/core/tokenize/util.js';
import { simplify } from '../helper/token-stream-transformer.js';

/**
 * @import { Grammar } from '../../src/types.d.ts';
 */

describe('$rest grammar merging', () => {
	it('should not overwrite existing keys when expanding $rest in resolve()', () => {
		const prism = new Prism();
		/** @type {Grammar} */
		const interpolationInside = {
			antiquotation: /^\$/,
			punctuation: /^\$\{|\}$/,
			$rest: 'root',
		};
		/** @type {Grammar} */
		const root = {
			keyword: /\b(?:else|if|then)\b/,
			operator: /[+$]/,
			string: {
				pattern: /"(?:[^"\\]|\\.)*"/,
				inside: {
					interpolation: {
						pattern: /\$\{[^}]*\}/,
						inside: interpolationInside,
					},
				},
			},
		};
		prism.languageRegistry.add({ id: 'root', grammar: root });

		const resolved = /** @type {Grammar} */ (resolve.call(prism, interpolationInside));

		assert.strictEqual(Object.hasOwn(resolved, '$rest'), false);
		assert.deepStrictEqual(Object.keys(resolved), [
			'antiquotation',
			'punctuation',
			'keyword',
			'operator',
			'string',
		]);
		assert.strictEqual(resolved['antiquotation'], interpolationInside['antiquotation']);
	});

	it('should preserve existing key priority and order over $rest entries when tokenizing', () => {
		const prism = new Prism();
		/** @type {Grammar} */
		const lang = {
			operator: /\$/,
			keyword: /\b(?:in|let)\b/,
			string: {
				pattern: /"(?:[^"\\$]|\\[\s\S]|\$(?!\{)|\$\{[^}]*\})*"/,
				greedy: true,
				inside: {
					interpolation: {
						pattern: /\$\{[^}]*\}/,
						inside: {
							antiquotation: /\$/,
							punctuation: /[{}]/,
							$rest: 'rest-lang',
						},
					},
				},
			},
		};

		prism.languageRegistry.add({ id: 'rest-lang', grammar: lang });

		const resolvedGrammar = /** @type {Grammar} */ (
			prism.languageRegistry.getLanguage('rest-lang')?.resolvedGrammar
		);
		const tokens = simplify(prism.tokenize('"a ${let} c"', resolvedGrammar));

		assert.deepStrictEqual(tokens, [
			[
				'string',
				[
					'"a ',
					[
						'interpolation',
						[
							['antiquotation', '$'],
							['punctuation', '{'],
							['keyword', 'let'],
							['punctuation', '}'],
						],
					],
					' c"',
				],
			],
		]);
	});

	it('should drop $rest cleanly when referenced target is missing', () => {
		const prism = new Prism();
		/** @type {Grammar} */
		const local = {
			keyword: /\bfoo\b/,
			$rest: 'non-existent-lang',
		};
		const resolved = /** @type {Grammar} */ (resolve.call(prism, local));

		assert.strictEqual(Object.hasOwn(resolved, '$rest'), false);
		assert.deepStrictEqual(Object.keys(resolved), ['keyword']);
	});
});
