import clike from './clike.js';

/** @type {import('../types.d.ts').LanguageProto<'kotlin'>} */
export default {
	id: 'kotlin',
	base: clike,
	alias: ['kt', 'kts'],
	grammar () {
		const interpolationInside = {
			'interpolation-punctuation': {
				pattern: /^\$\{?|\}$/,
				alias: 'punctuation',
			},
			'expression': {
				pattern: /[\s\S]+/,
				inside: 'kotlin',
			},
		};

		const annotation = {
			pattern: /\B@(?:\w+:)?(?:[A-Z]\w*|\[[^\]]+\])/,
			alias: 'builtin',
		};

		const keyword = {
			// The lookbehind prevents wrong highlighting of e.g. kotlin.properties.get
			pattern:
				/(^|[^.])\b(?:abstract|actual|annotation|as|break|by|catch|class|companion|const|constructor|continue|crossinline|data|do|dynamic|else|enum|expect|external|final|finally|for|fun|get|if|import|in|infix|init|inline|inner|interface|internal|is|lateinit|noinline|null|object|open|operator|out|override|package|private|protected|public|reified|return|sealed|set|super|suspend|tailrec|this|throw|to|try|typealias|val|var|vararg|when|where|while)\b/,
			lookbehind: true,
		};

		// Type arguments can hold function types, so brackets nest and the `>` of `->` closes nothing
		let typeArguments = /[\w\s,.?*:&@]|->/.source;
		for (let i = 0; i < 3; i++) {
			typeArguments = /[\w\s,.?*:&@]|->|<(?:<self>)*>|\((?:<self>)*\)/.source.replace(
				/<self>/g,
				() => typeArguments
			);
		}

		return {
			'keyword': keyword,
			'function': [
				{
					pattern: /(?:`[^\r\n`]+`|\b\w+)(?=\s*\()/,
					greedy: true,
				},
				{
					pattern: /(\.)(?:`[^\r\n`]+`|\w+)(?=\s*\{)/,
					lookbehind: true,
					greedy: true,
				},
			],
			'number':
				/\b(?:0[xX][\da-fA-F]+(?:_[\da-fA-F]+)*|0[bB][01]+(?:_[01]+)*|\d+(?:_\d+)*(?:\.\d+(?:_\d+)*)?(?:[eE][+-]?\d+(?:_\d+)*)?)(?:[fFL]|[uU]L?)?\b/,
			'operator':
				/\+[+=]?|-[-=>]?|==?=?|!(?:!|==?)?|[\/*%<>]=?|[?:]:?|\.\.|&&|\|\||\b(?:and|inv|or|shl|shr|ushr|xor)\b/,
			$insertBefore: {
				'string': {
					// https://kotlinlang.org/spec/expressions.html#string-interpolation-expressions
					'string-literal': [
						{
							pattern: /"""(?:[^$]|\$(?:(?!\{)|\{(?:[^{}]|\{[^{}]*\})*\}))*?"""/,
							alias: 'multiline',
							greedy: true,
							inside: {
								'interpolation': {
									pattern: /\$(?:[a-z_]\w*|\{(?:[^{}]|\{[^{}]*\})*\})/i,
									inside: interpolationInside,
								},
								'string': /[\s\S]+/,
							},
						},
						{
							pattern:
								/"(?:[^"\\\r\n$]|\\.|\$(?:(?!\{)|\{(?:[^{}]|\{[^{}]*\})*\}))*"/,
							alias: 'singleline',
							greedy: true,
							inside: {
								'interpolation': {
									pattern:
										/((?:^|[^\\])(?:\\{2})*)\$(?:[a-z_]\w*|\{(?:[^{}]|\{[^{}]*\})*\})/i,
									lookbehind: true,
									inside: interpolationInside,
								},
								'string': /[\s\S]+/,
							},
						},
					],
					'char': {
						// https://kotlinlang.org/spec/expressions.html#character-literals
						pattern: /'(?:[^'\\\r\n]|\\(?:.|u[a-fA-F0-9]{0,4}))'/,
						greedy: true,
					},
				},
				'keyword': {
					'generics': {
						// `<` has to touch the name before it, so that `a < b` stays a comparison
						pattern: RegExp(
							/(\b[a-z_]\w*|\b(?:fun|va[lr])\s+)/.source +
								`<(?:${typeArguments})*>(?![\\w>])`,
							'i'
						),
						lookbehind: true,
						inside: {
							'annotation': annotation,
							'keyword': keyword,
							'class-name': /\b[A-Z]\w*/,
							'operator': /->|[?*&]/,
							'punctuation': /[<>(),.:]/,
						},
					},
					'annotation': annotation,
				},
				'function': {
					'label': {
						pattern: /\b\w+@|@\w+\b/,
						alias: 'symbol',
					},
				},
			},
			$delete: ['class-name', 'string'],
		};
	},
};
