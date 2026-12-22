/** @type {import('../types.d.ts').LanguageProto<'blyx'>} */
export default {
	id: 'blyx',
	grammar () {
		let multilineComment = /\/\*(?:[^*/]|\*(?!\/)|\/(?!\*)|<self>)*\*\//.source;
		for (let i = 0; i < 2; i++) {
			// support 4 levels of nested comments
			multilineComment = multilineComment.replace(/<self>/g, () => multilineComment);
		}
		multilineComment = multilineComment.replace(/<self>/g, () => /[^\s\S]/.source);

		const string = {
			pattern: /"(?:\\[\s\S]|[^\\"])*"/,
			greedy: true,
		};

		return {
			'shebang': {
				pattern: /^#!(?!\[).*/,
				greedy: true,
				alias: 'comment',
			},
			'comment': [
				{
					pattern: RegExp(/(^|[^\\])/.source + multilineComment),
					lookbehind: true,
					greedy: true,
				},
				{
					pattern: /(^|[^\\:])\/\/.*/,
					lookbehind: true,
					greedy: true,
				},
			],
			'string': string,
			'char': {
				pattern: /'(?:\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]{1,6}\}|.)|[^\\\r\n'])'/,
				greedy: true,
			},
			'attribute': {
				pattern: /#!?\[(?:[^[\]"]|"(?:\\[\s\S]|[^\\"])*")*\]/,
				greedy: true,
				alias: 'attr-name',
				inside: {
					'string': string,
				},
			},
			'function-definition': {
				pattern: /(\bfn\s+)[a-zA-Z_]\w*/,
				lookbehind: true,
				alias: 'function',
			},
			'type-definition': {
				pattern: /(\b(?:enum|struct|trait|type)\s+)[a-zA-Z_]\w*/,
				lookbehind: true,
				alias: 'class-name',
			},
			'module-declaration': {
				pattern: /(\bmod\s+)[a-z][a-z_\d]*/,
				lookbehind: true,
				alias: 'namespace',
			},
			'keyword': [
				/\b(?:actor|as|async|await|break|const|continue|dyn|else|enum|extern|fn|for|generate|gpu|if|impl|in|let|loop|match|mod|move|mut|null|orchestrate|parallel|pub|reason|ref|return|self|spawn|struct|super|task|tensor|trait|type|unsafe|use|where|while)\b/,
				/\b(?:bool|char|f(?:32|64)|[iu](?:8|16|32|64|128|size)|str)\b/,
			],
			'boolean': /\b(?:false|true)\b/,
			'macro': {
				pattern: /\b[a-zA-Z_]\w*!/,
				alias: 'property',
			},
			'function': /\b[a-z_]\w*(?=\s*(?:::\s*<|\())/,
			'constant': /\b[A-Z_][A-Z_\d]+\b/,
			'class-name': /\b[A-Z]\w*\b/,
			'namespace': {
				pattern: /(?:\b[a-z][a-z_\d]*\s*::\s*)*\b[a-z][a-z_\d]*\s*::(?!\s*<)/,
				inside: {
					'punctuation': /::/,
				},
			},
			'number':
				/\b(?:0x[\dA-Fa-f](?:_?[\dA-Fa-f])*|0o[0-7](?:_?[0-7])*|0b[01](?:_?[01])*|\d(?:_?\d)*(?:\.\d(?:_?\d)*)?(?:[Ee][+-]?\d(?:_?\d)*)?)(?:_?(?:f32|f64|[iu](?:8|16|32|64|128|size)))?\b/,
			'punctuation': /->|\.\.=|\.\.|::|[{}[\];(),:.]/,
			'operator': /[-+*/%!^]=?|=[=>]?|&[&=]?|\|[|=]?|<<?=?|>>?=?|[?@]/,
		};
	},
};
