import markup from './markup.js';

/** @type {import('../types.d.ts').LanguageProto<'handlebars'>} */
export default {
	id: 'handlebars',
	inner: markup,
	alias: ['hbs', 'mustache'],
	grammar: {
		'handlebars': {
			// A `{{!-- comment --}}` can contain `}}`, but not the start of another comment,
			// because in Mustache `{{!-- comment }}` is complete
			pattern:
				/\{\{~?!(?=--)(?:(?!\{\{~?!)[\s\S])*?--~?\}\}|\{\{\{[\s\S]+?\}\}\}|\{\{[\s\S]+?\}\}/,
			inside: {
				'comment': /^\{\{~?![\s\S]+/,
				'delimiter': {
					pattern: /^\{\{\{?|\}\}\}?$/,
					alias: 'punctuation',
				},
				'string': /(["'])(?:\\.|(?!\1)[^\\\r\n])*\1/,
				'number': /\b0x[\dA-Fa-f]+\b|(?:\b\d+(?:\.\d*)?|\B\.\d+)(?:[Ee][+-]?\d+)?/,
				'boolean': /\b(?:false|true)\b/,
				'block': {
					pattern: /^(\s*(?:~\s*)?)[#\/]\S+?(?=\s*(?:~\s*)?$|\s)/,
					lookbehind: true,
					alias: 'keyword',
				},
				'brackets': {
					pattern: /\[[^\]]+\]/,
					inside: {
						punctuation: /\[|\]/,
						variable: /[\s\S]+/,
					},
				},
				'punctuation': /[!"#%&':()*+,.\/;<=>@\[\\\]^`{|}~]/,
				'variable': /[^!"#%&'()*+,\/;<=>@\[\\\]^`{|}~\s]+/,
			},
		},
	},
};
