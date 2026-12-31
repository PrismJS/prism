import clike from './clike.js';

/** @type {import('../types.d.ts').LanguageProto<'groovy'>} */
export default {
	id: 'groovy',
	base: clike,
	grammar () {
		const interpolation = {
			pattern: /((?:^|[^\\$])(?:\\{2})*)\$(?:\w+|\{[^{}]*\})/,
			lookbehind: true,
			inside: {
				'interpolation-punctuation': {
					pattern: /^\$\{?|\}$/,
					alias: 'punctuation',
				},
				'expression': {
					pattern: /[\s\S]+/,
					inside: 'groovy',
				},
			},
		};

		return {
			'string': {
				// https://groovy-lang.org/syntax.html#_dollar_slashy_string
				pattern: /'''(?:[^\\]|\\[\s\S])*?'''|'(?:\\.|[^\\'\r\n])*'/,
				greedy: true,
			},
			'keyword':
				/\b(?:abstract|as|assert|boolean|break|byte|case|catch|char|class|const|continue|def|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|in|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|trait|transient|try|void|volatile|while)\b/,
			'number':
				/\b(?:0b[01_]+|0x[\da-f_]+(?:\.[\da-f_p\-]+)?|[\d_]+(?:\.[\d_]+)?(?:e[+-]?\d+)?)[glidf]?\b/i,
			'operator': {
				pattern:
					/(^|[^.])(?:~|==?~?|\?[.:]?|\*(?:[.=]|\*=?)?|\.[@&]|\.\.<|\.\.(?!\.)|-[-=>]?|\+[+=]?|!=?|<(?:<=?|=>?)?|>(?:>>?=?|=)?|&[&=]?|\|[|=]?|\/=?|\^=?|%=?)/,
				lookbehind: true,
			},
			'punctuation': /\.+|[{}[\];(),:$]/,
			$insert: {
				'shebang': {
					$before: 'string',
					pattern: /#!.+/,
					alias: 'comment',
					greedy: true,
				},
				'interpolation-string': {
					$before: 'string',
					// TODO: Slash strings (e.g. /foo/) can contain line breaks but this will cause a lot of trouble with
					// simple division (see JS regex), so find a fix maybe?
					// A `/` after a value is a division: `a / 2 + b / 2`
					pattern:
						/"""(?:[^\\]|\\[\s\S])*?"""|"(?:\\.|[^\\"\r\n])*"|(?=\/)(?<=(?:^|[^\s\w$)\]}"']|\b(?:assert|case|in|return))[\t ]*)\/(?:\\.|[^\\/\r\n])+\/|\$\/(?:[^/$]|\$(?:[/$]|(?![/$]))|\/(?!\$))*\/\$/m,
					greedy: true,
					inside: {
						'interpolation': interpolation,
						'string': /[\s\S]+/,
					},
				},
				'spock-block': {
					$before: 'punctuation',
					pattern: /\b(?:and|cleanup|expect|given|setup|then|when|where):/,
				},
				'annotation': {
					$before: 'function',
					pattern: /(^|[^.])@\w+/,
					lookbehind: true,
					alias: 'punctuation',
				},
			},
		};
	},
};
