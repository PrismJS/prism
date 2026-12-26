/** @type {import('../types.d.ts').LanguageProto<'fid'>} */
export default {
	id: 'fid',
	alias: 'fides',
	grammar () {
		const escapes = /\\(?:["'\\abefnrtv]|0[0-7]{2}|x[0-9A-Fa-f]{2})/;

		const KEYWORD =
			'\\b(?:as|async|await|backward|break|cap|comptime|const|continue|defer|do|dyn|else|ensure|enum|extern|for|given|grad|guard|handle|if|impl|in|interrupt|is|kernel|layer|loop|match|model|module|move|mut|on|persist|pub|query|region|resume|return|sandbox|select|spawn|state|static|struct|system|try|txn|type|unsafe|use|val|var|void|where|while|with|yield)\\b';

		const BUILTIN =
			'\\b(?:assert|assert_eq|bool|f32|f64|false|i128|i16|i32|i64|i8|isize|print|print_float|print_int|print_str|println|str|true|u128|u16|u32|u64|u8|usize|void)\\b';

		const NUMBER =
			/\b(?:0b[01_]+|0o[0-7_]+|0x[\da-fA-F_]+(?:\.[\da-fA-F_pP+-]*)?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?)\b/;

		const PLACEHOLDER = {
			pattern: /\{[^{}\n]*\}/,
			inside: {
				'keyword': new RegExp(KEYWORD),
				'builtin': new RegExp(BUILTIN),
				'number': NUMBER,
				'string': [
					{
						pattern: /f"[^"\n]*"/,
						greedy: true,
					},
					{
						pattern: /"(?:\\.|[^"\\\n])*"/,
						greedy: true,
						inside: { 'escape': escapes },
					},
				],
				'char': {
					pattern: /'(?:\\.|[^'\\\n])'/,
					greedy: true,
					inside: { 'escape': escapes },
				},
				'punctuation': /[{}(),.:]/,
			},
		};

		return {
			'comment': [
				{
					pattern:
						/\/\*(?:[^/*]|\/(?!\*)|\*(?!\/)|\/\*(?:\*(?!\/)|[^*])*(?:\*\/|$))*(?:\*\/|$)/,
					greedy: true,
				},
				{
					pattern: /\/\/[^\n\r]*/,
					greedy: true,
				},
			],

			'annotation': {
				pattern: /@[a-zA-Z_]\w*(?:\([^()\n]*\))?/,
				inside: {
					'string': {
						pattern: /"(?:\\.|[^"\\\n])*"/,
						greedy: true,
						inside: { 'escape': escapes },
					},
					'keyword': new RegExp(BUILTIN),
					'number': NUMBER,
					'punctuation': /[(),]/,
				},
			},

			'capability-list': {
				pattern: /\bwith\s*\{[^{}\n]*\}/,
				inside: {
					'keyword': new RegExp(KEYWORD),
					'constant': /\b[A-Z][A-Z0-9_]*\b/,
					'punctuation': /[{},]/,
				},
			},

			'fstring': {
				pattern: /f"(?:[^"\\\n]|\\.)*"/,
				greedy: true,
				inside: {
					'escape': escapes,
					'interpolation': {
						pattern: /\{[^{}\n]*\}/,
						inside: PLACEHOLDER.inside,
					},
				},
			},

			'raw-string': [
				{
					pattern: /r(#+)"(?:[^"\n]|"(?!\1))*"\1/,
					greedy: true,
				},
				{
					pattern: /r"(?:[^"\n])*"/,
					greedy: true,
				},
			],

			'string': {
				pattern: /"(?:\\.|[^"\\\n])*"/,
				greedy: true,
				inside: { 'escape': escapes },
			},

			'char': {
				pattern: /'(?:\\.|[^'\\\n])'/,
				greedy: true,
				inside: { 'escape': escapes },
			},

			'lifetime': {
				pattern: /'[a-zA-Z_]\w*/,
				greedy: true,
				alias: 'type',
			},

			'class-name': {
				pattern: /\b[A-Z]\w*(?:::[A-Z]?\w+)*/,
				greedy: true,
			},

			'keyword': new RegExp(KEYWORD),

			'builtin': new RegExp(BUILTIN),

			'number': NUMBER,

			'operator':
				/->|=>|==|!=|<=|>=|&&|\|\||<<|>>|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|\.\.=|\.\.|::|[+\-*/%&|^!~<>=]/,

			'punctuation': /[{}[\];(),.:]/,
		};
	},
};
