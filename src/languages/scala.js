import java from './java.js';

/** @type {import('../types.d.ts').LanguageProto<'scala'>} */
export default {
	id: 'scala',
	base: java,
	grammar () {
		return {
			'comment': [
				{
					// Allow one level of nesting
					pattern:
						/(^|[^\\])\/\*(?:[^/*]|\/(?!\*)|\*(?!\/)|\/\*(?:[^*]|\*(?!\/))*(?:\*\/|$))*(?:\*\/|$)/,
					lookbehind: true,
					greedy: true,
				},
				{
					pattern: /(^|[^\\:])\/\/.*/,
					lookbehind: true,
					greedy: true,
				},
			],
			'triple-quoted-string': {
				pattern: /"""[\s\S]*?"""/,
				greedy: true,
				alias: 'string',
			},
			'string': {
				pattern: /("|')(?:\\.|(?!\1)[^\\\r\n])*\1/,
				greedy: true,
			},
			'keyword':
				/<-|=>|\b(?:abstract|case|catch|class|def|derives|do|else|enum|extends|extension|final|finally|for|forSome|given|if|implicit|import|infix|inline|lazy|match|new|null|object|opaque|open|override|package|private|protected|return|sealed|self|super|this|throw|trait|transparent|try|type|using|val|var|while|with|yield)\b/,
			'number':
				/\b0(?:b[01_]+|x[\da-f_]+)l?|(?:\b\d[\d_]*(?:\.\d[\d_]*)?|\B\.\d[\d_]*)(?:e[+-]?\d[\d_]*)?[dfl]?/i,
			'builtin':
				/\b(?:Any|AnyRef|AnyVal|Boolean|Byte|Char|Double|Float|Int|Long|Nothing|Short|String|Unit)\b/,
			'symbol': /'[^\d\s\\]\w*/,
			$insert: {
				'string-interpolation': {
					$before: 'triple-quoted-string',
					pattern:
						/\b[a-z]\w*(?:"""(?:[^$]|\$(?:[^{]|\{(?:[^{}]|\{[^{}]*\})*\}))*?"""|"(?:[^$"\r\n]|\$(?:[^{]|\{(?:[^{}]|\{[^{}]*\})*\}))*")/i,
					greedy: true,
					inside: {
						'id': {
							pattern: /^\w+/,
							greedy: true,
							alias: 'function',
						},
						'escape': {
							pattern: /\\\$"|\$[$"]/,
							greedy: true,
							alias: 'symbol',
						},
						'interpolation': {
							pattern: /\$(?:\w+|\{(?:[^{}]|\{[^{}]*\})*\})/,
							greedy: true,
							inside: {
								'punctuation': /^\$\{?|\}$/,
								'expression': {
									pattern: /[\s\S]+/,
									inside: 'scala',
								},
							},
						},
						'string': /[\s\S]+/,
					},
				},
			},
			$delete: ['doc-comment', 'class-name', 'function', 'constant'],
		};
	},
};
