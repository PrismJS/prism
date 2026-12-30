import { assert } from 'chai';
import { Prism } from '../../src/core/prism.js';
import { simplify } from '../helper/token-stream-transformer.js';

describe('$self grammar references', () => {
	const base = {
		id: 'base',
		grammar: {
			'group': {
				pattern: /\[\w+\]/,
				inside: {
					'content': { pattern: /\w+/, inside: '$self' },
				},
			},
			'word': /base/,
		},
	};
	const extended = {
		id: 'extended',
		base,
		grammar: { 'keyword': /new/ },
	};

	it('should resolve through inline grammars without a registered id', () => {
		const prism = new Prism();
		assert.deepStrictEqual(simplify(prism.tokenize('[base]', base.grammar)), [
			['group', ['[', ['content', [['word', 'base']]], ']']],
		]);
	});

	it('should use the extending language without changing its base', () => {
		const prism = new Prism();
		prism.languageRegistry.add(extended);
		assert.include(prism.highlight('[new]', 'extended'), 'class="token keyword">new<');
		assert.notInclude(prism.highlight('[new]', 'base'), 'class="token keyword"');
	});

	it('should use the closest language inside an embedded grammar', () => {
		const prism = new Prism();
		prism.languageRegistry.add(extended);
		const grammar = {
			'script': { pattern: /\[\w+\]/, inside: 'extended' },
			'outer': /new/,
		};
		assert.deepStrictEqual(simplify(prism.tokenize('[new] new', grammar)), [
			['script', [['group', ['[', ['content', [['keyword', 'new']]], ']']]]],
			['outer', 'new'],
		]);
	});

	it('should recognize a language embedded by its resolved grammar object', () => {
		const prism = new Prism();
		prism.languageRegistry.add({
			id: 'outer',
			require: extended,
			grammar ({ languages }) {
				return { 'script': { pattern: /\[\w+\]/, inside: languages.extended } };
			},
		});
		assert.include(prism.highlight('[new]', 'outer'), 'class="token keyword">new<');
	});

	it('should switch languages when $rest refers to another language', () => {
		const prism = new Prism();
		prism.languageRegistry.add(extended);
		const grammar = {
			'script': { pattern: /\[\w+\]/, inside: { $rest: 'extended' } },
		};
		assert.include(
			prism.highlight('[new]', 'outer', { grammar }),
			'class="token keyword">new<'
		);
	});

	it('should keep the language in a grammar returned for a named group', () => {
		const prism = new Prism();
		const grammar = {
			'group': {
				pattern: /\[(?<content>\w+)\]/,
				inside: { 'content': () => ({ $rest: '$self' }) },
			},
			'word': /text/,
		};
		assert.deepStrictEqual(simplify(prism.tokenize('[text]', grammar)), [
			['group', ['[', ['content', [['word', 'text']]], ']']],
		]);
	});

	it('should append the current language to local rules with $rest', () => {
		const prism = new Prism();
		const grammar = {
			'group': {
				pattern: /\(\w+\)/,
				inside: { 'punctuation': /[()]/, $rest: '$self' },
			},
			'word': /text/,
		};
		assert.deepStrictEqual(simplify(prism.tokenize('(text)', grammar)), [
			[
				'group',
				[
					['punctuation', '('],
					['word', 'text'],
					['punctuation', ')'],
				],
			],
		]);
	});
});
