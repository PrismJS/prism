import { toArray } from '../util/iterables.js';
import { insertBefore } from '../util/language-util.js';
import javascript from './javascript.js';

/** @type {import('../types.d.ts').LanguageProto<'typescript'>} */
export default {
	id: 'typescript',
	require: javascript,
	alias: 'ts',
	grammar ({ extend }) {
		const typeInside = /** @type {import('../types.d.ts').Grammar} */ ({});

		const typescript = extend('javascript', {
			'class-name': {
				pattern:
					/(\b(?:class|extends|implements|instanceof|interface|new|type)\s+)(?!keyof\b)(?!\s)[_$a-zA-Z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*(?:\s*<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>)?/,
				lookbehind: true,
				greedy: true,
				inside: typeInside,
			},
			'builtin':
				/\b(?:Array|Function|Promise|any|boolean|console|never|number|string|symbol|unknown)\b/,
		});

		typescript.keyword = [
			...toArray(/** @type {import('../types.d.ts').GrammarTokens} */ (typescript).keyword),

			// The keywords TypeScript adds to JavaScript
			/\b(?:abstract|declare|is|keyof|out|readonly|require|satisfies)\b/,
			// keywords that have to be followed by an identifier
			/\b(?:asserts|infer|interface|module|namespace|type)\b(?=\s*(?:[{_$a-zA-Z\xA0-\uFFFF]|$))/,
			// This is for `import type *, {}`
			/\btype\b(?=\s*(?:[\{*]|$))/,
		];

		// doesn't work with TS because TS is too complex
		delete typescript['parameter'];
		delete typescript['literal-property'];

		// a version of typescript specifically for highlighting types
		Object.assign(typeInside, typescript);
		delete typeInside['class-name'];

		const name = /(?!\s)[_$a-zA-Z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*/.source;
		// strings, comments and arrows are skipped as a whole, so their `>` and `{` don't end the list early
		// (comments stop at `<` to keep the backtracking linear)
		const chunk =
			/[^<>'"`/=]|=>|=(?!>)|'(?:\\[\s\S]|[^'\\\r\n])*'|"(?:\\[\s\S]|[^"\\\r\n])*"|`(?:\\[\s\S]|[^\\`])*`|\/\*(?:[^*<]|\*(?!\/))*\*\/|\/\/[^<\r\n]*(?![^\r\n])/
				.source;
		const generic = `(?:\\s*<(?:${chunk}|<(?:${chunk}|<(?:${chunk})*>)*>)*>)?`;
		const type = `${name}(?:\\s*\\.\\s*${name})*${generic}`;

		insertBefore(typescript, 'class-name', {
			// two or more types after `extends` or `implements`, e.g. interface Foo extends Bar, Baz<T> {
			'type-list': {
				pattern: RegExp(
					`(\\b(?:extends|implements)\\s+)${type}(?:\\s*,\\s*${type})+(?=\\s*\\{)`
				),
				lookbehind: true,
				greedy: true,
				inside: {
					'class-name': {
						pattern: RegExp(name + generic),
						inside: typeInside,
					},
					'punctuation': /[.,]/,
				},
			},
		});

		insertBefore(typescript, 'function', {
			'decorator': {
				pattern: /@[$\w\xA0-\uFFFF]+/,
				inside: {
					'at': {
						pattern: /^@/,
						alias: 'operator',
					},
					'function': /^[\s\S]+/,
				},
			},
			'generic-function': {
				// e.g. foo<T extends "bar" | "baz">( ...
				pattern:
					/#?(?!\s)[_$a-zA-Z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*\s*<(?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*>(?=\s*\()/,
				greedy: true,
				inside: {
					'function': /^#?(?!\s)[_$a-zA-Z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*/,
					'generic': {
						pattern: /<[\s\S]+/, // everything after the first <
						alias: 'class-name',
						inside: typeInside,
					},
				},
			},
		});

		return typescript;
	},
};
