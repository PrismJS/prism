import json from './json.js';

/** @type {import('../types.d.ts').LanguageProto<'json5'>} */
export default {
	id: 'json5',
	base: json,
	grammar () {
		const string = /("|')(?:\\(?:\r\n?|\n|.)|(?!\1)[^\\\r\n])*\1/;

		return {
			'property': [
				{
					pattern: RegExp(string.source + '(?=\\s*:)'),
					greedy: true,
				},
				{
					pattern: /(?!\s)[_$a-zA-Z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*(?=\s*:)/,
					alias: 'unquoted',
				},
			],
			'string': {
				pattern: string,
				greedy: true,
			},
			'number':
				/[+-]?\b(?:NaN|Infinity|0[xX][a-fA-F\d]+)\b|[+-]?(?:\b\d+(?:\.\d*)?|\B\.\d+)(?:[eE][+-]?\d+\b)?/,
		};
	},
};
