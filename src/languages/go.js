import clike from './clike.js';

/** @type {import('../types.d.ts').LanguageProto<'go'>} */
export default {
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
			'keyword': keywords,
			'boolean': /\b(?:_|false|iota|nil|true)\b/,
			'number': [
				// binary and octal integers
				/\b0(?:b[01_]+|o[0-7_]+)i?\b/i,
				// hexadecimal integers and floats
				/\b0x(?:[a-f\d_]+(?:\.[a-f\d_]*)?|\.[a-f\d_]+)(?:p[+-]?\d+(?:_\d+)*)?i?(?!\w)/i,
				// decimal integers and floats
				/(?:\b\d[\d_]*(?:\.[\d_]*)?|\B\.\d[\d_]*)(?:e[+-]?[\d_]+)?i?(?!\w)/i,
			],
			'operator':
				/[*\/%^!=]=?|\+[=+]?|-[=-]?|\|[=|]?|&(?:=|&|\^=?)?|>(?:>=?|=)?|<(?:<=?|=|-)?|:=|\.\.\./,
			'builtin':
				/\b(?:any|append|bool|byte|cap|close|comparable|complex|complex(?:64|128)|copy|delete|error|float(?:32|64)|imag|u?int(?:8|16|32|64)?|len|make|new|panic|print(?:ln)?|real|recover|rune|string|uintptr)\b/,
			$insert: {
				// before `keyword`, so that `map` does not split `Keys[map[K]V](`
				'function': {
					$before: 'keyword',
					pattern: RegExp(
						/\b\w+(?=(?:\[(?:[^\[\]]|\[[^\[\]]*\])*\])?\()(?<!<keyword>|\b_)/.source.replace(
							/<keyword>/g,
							() => keywords.source
						)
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
