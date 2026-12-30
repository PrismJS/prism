import clike from './clike.js';

/** @type {import('../types.d.ts').LanguageProto<'vala'>} */
export default {
	id: 'vala',
	base: clike,
	grammar () {
		const keyword =
			/\b(?:abstract|as|assert|async|base|bool|break|case|catch|char|class|const|construct|continue|default|delegate|delete|do|double|dynamic|else|ensures|enum|errordomain|extern|finally|float|for|foreach|get|if|in|inline|int|int16|int32|int64|int8|interface|internal|is|lock|long|namespace|new|null|out|override|owned|params|private|protected|public|ref|requires|return|set|short|signal|sizeof|size_t|ssize_t|static|string|struct|switch|this|throw|throws|try|typeof|uchar|uint|uint16|uint32|uint64|uint8|ulong|unichar|unowned|ushort|using|value|var|virtual|void|volatile|weak|while|yield)\b/i;

		return {
			// Classes copied from csharp
			'class-name': [
				{
					// (Foo bar, Bar baz)
					pattern: /\b[A-Z]\w*(?:\.\w+)*\b(?=(?:\?\s+|\*?\s+\*?)\w)/,
					inside: {
						punctuation: /\./,
					},
				},
				{
					// [Foo]
					pattern: /(\[)[A-Z]\w*(?:\.\w+)*\b/,
					lookbehind: true,
					inside: {
						punctuation: /\./,
					},
				},
				{
					// class Foo : Bar
					pattern:
						/(\b(?:class|interface)\s+[A-Z]\w*(?:\.\w+)*\s*:\s*)[A-Z]\w*(?:\.\w+)*\b/,
					lookbehind: true,
					inside: {
						punctuation: /\./,
					},
				},
				{
					// class Foo
					pattern:
						/((?:\b(?:class|enum|interface|new|struct)\s+)|(?:catch\s+\())[A-Z]\w*(?:\.\w+)*\b/,
					lookbehind: true,
					inside: {
						punctuation: /\./,
					},
				},
			],
			'keyword': keyword,
			'function': /\b\w+(?=\s*\()/,
			'number': /(?:\b0x[\da-f]+\b|(?:\b\d+(?:\.\d*)?|\B\.\d+)(?:e[+-]?\d+)?)(?:f|u?l?)?/i,
			'operator': /\+\+|--|&&|\|\||<<=?|>>=?|=>|->|~|[+\-*\/%&^|=!<>]=?|\?\??|\.\.\./,
			'punctuation': /[{}[\];(),.:]/,
			'constant': /\b[A-Z0-9_]+\b/,
			$insertBefore: {
				'class-name': {
					'generics': {
						// `<` has to touch the name before it, so that `a < b` stays a comparison
						pattern:
							/(\b[a-z_]\w*)<(?:[\w\s,.?*[\]]|<(?:[\w\s,.?*[\]]|<(?:[\w\s,.?*[\]]|<[\w\s,.?*[\]]*>)*>)*>)*>(?![\w>])/i,
						lookbehind: true,
						inside: {
							'keyword': keyword,
							'class-name': /\b[A-Z]\w*/,
							'operator': /[?*]/,
							'punctuation': /[<>,.[\]]/,
						},
					},
				},
			},
			$insert: {
				'raw-string': {
					$before: 'string',
					pattern: /"""[\s\S]*?"""/,
					greedy: true,
					alias: 'string',
				},
				'template-string': {
					$before: 'string',
					pattern: /@"[\s\S]*?"/,
					greedy: true,
					inside: {
						'interpolation': {
							pattern: /\$(?:\([^)]*\)|[a-zA-Z]\w*)/,
							inside: {
								'delimiter': {
									pattern: /^\$\(?|\)$/,
									alias: 'punctuation',
								},
								$rest: 'vala',
							},
						},
						'string': /[\s\S]+/,
					},
				},
				'regex': {
					$before: 'keyword',
					pattern:
						/\/(?:\[(?:[^\]\\\r\n]|\\.)*\]|\\.|[^/\\\[\r\n])+\/[imsx]{0,4}(?=\s*(?:$|[\r\n,.;})\]]))/,
					greedy: true,
					inside: {
						'regex-source': {
							pattern: /^(\/)[\s\S]+(?=\/[a-z]*$)/,
							lookbehind: true,
							alias: 'language-regex',
							inside: 'regex',
						},
						'regex-delimiter': /^\//,
						'regex-flags': /^[a-z]+$/,
					},
				},
			},
		};
	},
};
