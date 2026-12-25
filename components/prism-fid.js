Prism.languages.fid = {
	'comment': [
		{
			pattern: /\/\/[/!].*/,
			greedy: true,
			alias: 'doc-comment'
		},
		{
			pattern: /\/\/.*/,
			greedy: true
		},
		{
			pattern: /\/\*[\s\S]*?\*\//,
			greedy: true
		}
	],
	'annotation': {
		pattern: /@[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/,
		greedy: true
	},
	'string': [
		{
			// f"..." with {expression} interpolation
			pattern: /\bf"(?:\\[\s\S]|\{(?:[^{}]|\{[^{}]*\})*\}|[^"\\{\n])*"/,
			greedy: true,
			inside: {
				'interpolation': {
					pattern: /\{(?:[^{}]|\{[^{}]*\})*\}/,
					inside: {
						'expression': {
							pattern: /[\s\S]+/,
							inside: Prism.languages.fid
						},
						'punctuation': /^\{|\}$/
					}
				},
				'escape': /\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|.)/,
				'punctuation': /^"|"$/
			}
		},
		{
			// raw string with hashes: r#"..."# (may contain unescaped ")
			pattern: /\br#"(?:[^"]|"(?!#))*"#/,
			greedy: true,
			inside: {
				'punctuation': /^r#"|"#$/
			}
		},
		{
			// raw string: r"..."
			pattern: /\br"[^"\n]*"/,
			greedy: true,
			inside: {
				'punctuation': /^r"|"$/
			}
		},
		{
			pattern: /"(?:\\[\s\S]|[^"\\\n])*"/,
			greedy: true,
			inside: {
				'escape': /\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|.)/,
				'punctuation': /^"|"$/
			}
		}
	],
	'char': {
		pattern: /'(?:\\[\s\S]|[^'\\\n])'/,
		greedy: true,
		inside: {
			'escape': /\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|.)/
		}
	},
	'number': [
		/\b0[xX][0-9a-fA-F]+\b/,
		/\b0[bB][01]+\b/,
		/\b0[oO][0-7]+\b/,
		/\b\d[\d_]*\.\d[\d_]*([eE][+-]?\d+)?\b/,
		/\b\d[\d_]*\b/
	],
	'keyword': [
		{
			// fn name declarations: keyword 'fn' + function name
			pattern: /\bfn\s+[a-z_][A-Za-z0-9_]*/,
			inside: {
				'keyword': /^fn/,
				'function': /[a-z_][A-Za-z0-9_]*$/
			}
		},
		/\b(?:if|else|match|for|while|loop|break|continue|return|in|defer|handle|do|with|try|spawn|await|yield|guard|resume|select|region|sandbox|txn|query|grad|backward)\b/,
		/\b(?:val|var|const|type|struct|enum|impl|cap|module|static|extern|layer|model|component|system|state|on)\b/,
		/\b(?:pub|mut|dyn|async|comptime|interrupt|unsafe|persist|given|ensure|where|move)\b/,
		/\b(?:use|as|is|include|link)\b/,
		/\b(?:fn|self|true|false)\b/,
		/\b(?:i8|i16|i32|i64|i128|u8|u16|u32|u64|u128|f32|f64|bool|str|void|q8|q4)\b/,
		/!\s*[A-Z][A-Za-z0-9_]*/
	],
	'class-name': /\b[A-Z][A-Za-z0-9_]*\b/,
	'function': {
		// function calls: name(
		pattern: /\b[a-z_][A-Za-z0-9_]*(?=\s*\()/,
		greedy: true
	},
	'operator': /->|=>|::|\.\.=|\.\.|\?\?|\?\.|\|>|~>|&&|\|\||==|!=|<=|>=|<<=|>>=|[-+*/%&|^]=|<<|>>|[-+*/%=<>!&|^~?]/,
	'punctuation': /[{}()\[\].,;:#]/
};
