import clike from './clike.js';

/** @type {import('../types.d.ts').LanguageProto<'haxe'>} */
export default {
	id: 'haxe',
	base: clike,
	grammar () {
		const keyword =
			/\bthis\b|\b(?:abstract|as|break|case|cast|catch|class|continue|default|do|dynamic|else|enum|extends|extern|final|for|from|function|if|implements|import|in|inline|interface|macro|new|null|operator|overload|override|package|private|public|return|static|super|switch|throw|to|try|typedef|untyped|using|var|while)(?!\.)\b/;

		// Type arguments can hold function types, so brackets nest and the `>` of `->` closes nothing
		let typeArguments = /[\w\s,.?:&]|->/.source;
		for (let i = 0; i < 3; i++) {
			typeArguments =
				/[\w\s,.?:&]|->|<(?:<self>)*>|\((?:<self>)*\)|\{(?:<self>)*\}/.source.replace(
					/<self>/g,
					() => typeArguments
				);
		}

		return {
			'string': {
				// Strings can be multi-line
				pattern: /"(?:[^"\\]|\\[\s\S])*"/,
				greedy: true,
			},
			'class-name': [
				{
					pattern:
						/(\b(?:abstract|class|enum|extends|implements|interface|new|typedef)\s+)[A-Z_]\w*/,
					lookbehind: true,
				},
				// based on naming convention
				/\b[A-Z]\w*/,
			],
			// The final look-ahead prevents highlighting of keywords if expressions such as "haxe.macro.Expr"
			'keyword': keyword,
			'function': {
				pattern: /\b[a-z_]\w*(?=\s*(?:<[^<>]*>\s*)?\()/i,
				greedy: true,
			},
			'operator': /\.{3}|\+\+|--|&&|\|\||->|=>|(?:<<?|>{1,3}|[-+*/%!=&|^])=?|[?:~]/,
			$insert: {
				'string-interpolation': {
					$before: 'string',
					pattern: /'(?:[^'\\]|\\[\s\S])*'/,
					greedy: true,
					inside: {
						'interpolation': {
							pattern: /(^|[^\\])\$(?:\w+|\{[^{}]+\})/,
							lookbehind: true,
							inside: {
								'interpolation-punctuation': {
									pattern: /^\$\{?|\}$/,
									alias: 'punctuation',
								},
								'expression': {
									pattern: /[\s\S]+/,
									inside: 'haxe',
								},
							},
						},
						'string': /[\s\S]+/,
					},
				},
				'regex': {
					$before: 'class-name',
					pattern: /~\/(?:[^\/\\\r\n]|\\.)+\/[a-z]*/,
					greedy: true,
					inside: {
						'regex-flags': /\b[a-z]+$/,
						'regex-source': {
							pattern: /^(~\/)[\s\S]+(?=\/$)/,
							lookbehind: true,
							alias: 'language-regex',
							inside: 'regex',
						},
						'regex-delimiter': /^~\/|\/$/,
					},
				},
			},
			$insertBefore: {
				'class-name': {
					'generics': {
						// `<` has to touch the name before it, so that `a < b` stays a comparison
						pattern: RegExp(
							/(\b[a-z_]\w*)/.source + `<(?:${typeArguments})*>(?![\\w>])`,
							'i'
						),
						lookbehind: true,
						inside: {
							'keyword': keyword,
							'class-name': /\b[A-Z]\w*/,
							'operator': /->|[?&]/,
							'punctuation': /[<>(){},.:]/,
						},
					},
				},
				'keyword': {
					'preprocessor': {
						pattern: /#(?:else|elseif|end|if)\b.*/,
						alias: 'property',
					},
					'metadata': {
						pattern: /@:?[\w.]+/,
						alias: 'symbol',
					},
					'reification': {
						pattern: /\$(?:\w+|(?=\{))/,
						alias: 'important',
					},
				},
			},
		};
	},
};
