import registry from '../registry.js';
import clike from './clike.js';

// `\b` treats non-ASCII letters as word boundaries, so without this `forêt` would contain the keyword `for`.
// Go source is ASCII outside of strings, runes and comments, except for Unicode letters and digits in names.
const notInName = /(?![^\x00-\x7F\s])(?<![^\x00-\x7F\s]\w+)/.source;

/** @type {import('../types.d.ts').LanguageProto<'go'>} */
const Self = {
	id: 'go',
	base: clike,
	grammar () {
		const keywords =
			/\b(?:break|case|chan|const|continue|default|defer|else|fallthrough|for|func|go(?:to)?|if|import|interface|map|package|range|return|select|struct|switch|type|var)\b/;

		return {
			'string': {
				pattern: /(^|[^\\])"(?:\\.|[^"\\\r\n])*"|`[^`]*`/,
				lookbehind: true,
				greedy: true,
			},
			'keyword': RegExp(keywords.source + notInName),
			'boolean': RegExp(/\b(?:_|false|iota|nil|true)\b/.source + notInName),
			'number': [
				// binary and octal integers
				RegExp(/\b0(?:b[01_]+|o[0-7_]+)i?\b/.source + notInName, 'i'),
				// hexadecimal integers and floats
				RegExp(
					/\b0x(?:[a-f\d_]+(?:\.[a-f\d_]*)?|\.[a-f\d_]+)(?:p[+-]?\d+(?:_\d+)*)?i?(?!\w)/
						.source + notInName,
					'i'
				),
				// decimal integers and floats
				RegExp(
					/(?:\b\d[\d_]*(?:\.[\d_]*)?|\B\.\d[\d_]*)(?:e[+-]?[\d_]+)?i?(?!\w)/.source +
						notInName,
					'i'
				),
			],
			'operator':
				/[*\/%^!=]=?|\+[=+]?|-[=-]?|\|[=|]?|&(?:=|&|\^=?)?|>(?:>=?|=)?|<(?:<=?|=|-)?|:=|\.\.\./,
			'builtin': RegExp(
				/\b(?:any|append|bool|byte|cap|close|comparable|complex|complex(?:64|128)|copy|delete|error|float(?:32|64)|imag|u?int(?:8|16|32|64)?|len|make|new|panic|print(?:ln)?|real|recover|rune|string|uintptr)\b/
					.source + notInName
			),
			$insert: {
				// before `keyword`, so that `map` does not split `Keys[map[K]V](`
				'function': {
					$before: 'keyword',
					pattern: RegExp(
						/(?<![\p{L}\p{Nd}_])(?!(?:<keyword>|_)(?![\p{L}\p{Nd}_]))[\p{L}\p{Nd}_]+(?=(?:\[(?:[^\[\]]|\[[^\[\]]*\])*\])?\()/u.source.replace(
							/<keyword>/g,
							() => keywords.source
						),
						'u'
					),
				},
				'char': {
					$before: 'string',
					pattern: /'(?:\\.|[^'\\\r\n]){0,10}'/,
					greedy: true,
				},
			},
			$delete: ['class-name'],
		};
	},
};

export default Self;

registry.add(Self);
