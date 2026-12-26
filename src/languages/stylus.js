/** @type {import('../types.d.ts').LanguageProto<'stylus'>} */
export default {
	id: 'stylus',
	grammar () {
		const unit = {
			pattern: /(\b\d+)(?:%|[a-z]+)/,
			lookbehind: true,
		};
		// 123 -123 .123 -.123 12.3 -12.3
		const number = {
			pattern: /(^|[^\w.-])-?(?:\d+(?:\.\d+)?|\.\d+)/,
			lookbehind: true,
		};

		// A string, or a lone quote that the greedy `string` skips: `it's`.
		const string =
			/"[^"\\\r\n]*(?:\\[\s\S][^"\\\r\n]*)*"|'[^'\\\r\n]*(?:\\[\s\S][^'\\\r\n]*)*'|"(?![^"\\\r\n]*(?:\\[\s\S][^"\\\r\n]*)*")|'(?![^'\\\r\n]*(?:\\[\s\S][^'\\\r\n]*)*')/
				.source;
		// Quotes pair up inside a comment too, as the greedy `string` pairs them: in `/*"*/ f() "`, the call is in a string.
		const closedComment =
			/\/\*[^*"'\\\r\n]*(?:(?:\\[^*\r\n]|\\(?=\*)|\*(?!\/)|<<str>>)[^*"'\\\r\n]*)*\*\//.source.replace(
				'<<str>>',
				string
			);
		const special = /(?:["'\\]|\/[*/])/.source;

		const inside = /** @type {Grammar} */ ({
			// The prefix skips strings, so `'x/*'` does not start a comment.
			// It loops once per quote or `\`, not per character, and at most 10 000 times, so a huge line does not overflow the regex stack.
			'comment': {
				pattern: RegExp(
					'(^(?:[^"\'\\\\]*(?:' +
						string +
						'|\\\\[\\s\\S])){0,10000}?[^"\'\\\\]*?)' +
						/(?:\/\*[\s\S]*?(?:\*\/|$)|\/\/.*)/.source
				),
				lookbehind: true,
			},
			'url': {
				pattern:
					/\burl\((?:"[^"\r\n]*"|'[^'\r\n]*'|[^()\r\n]*(?:\([^()\r\n]*\)[^()\r\n]*)*)\)/i,
				greedy: true,
			},
			'string': {
				pattern:
					/(?=["'])(?<!(?:^|[^\\])(?:\\\\)*\\)("|')(?:(?!\1)[^\\\r\n]|\\(?:\r\n|[\s\S]))*\1/, // `\"` is not a quote
				greedy: true,
			},
			'interpolation': {
				pattern: /\{[^\r\n{}:]+\}/,
				alias: 'variable',
				inside: {
					'delimiter': {
						pattern: /^\{|\}$/,
						alias: 'punctuation',
					},
					$rest: null,
				},
			},
			// Balanced up to 4 levels: `a(b(c(d(1))))`.
			// A call holds at most 10 000 groups, a group inside it at most 100, and a group inside that at most 9, so a huge call does not overflow the regex stack.
			// The test for exponential backtracking cannot check larger caps.
			// Else up to the first `)`, for calls a string splits: `unit(add(1, 2), 'px')`.
			// Without the cap of 4 `(`, each call in `f(f(f(…` would highlight all the calls inside it again.
			'func': {
				pattern:
					/(?<![\w-])[\w-]+\((?:[^()]*(?:\([^()]*(?:\([^()]*(?:\([^()]*\)[^()]*){0,9}\)[^()]*){0,100}\)[^()]*){0,10000}|(?:[^()]*\(){1,3}[^()]*)\)/,
				inside: {
					'function': /^[^(]+/,
					$rest: null,
				},
			},
			'important': /\B!(?:important|optional)\b/i,
			'keyword': /(?<!\S)(?:(?:else|for|if|return|unless)(?=\s|$)|@[\w-]+)/,
			'hexcode': /#[\da-f]{3,6}/i,
			'color': [
				/\b(?:AliceBlue|AntiqueWhite|Aqua|Aquamarine|Azure|Beige|Bisque|Black|BlanchedAlmond|Blue|BlueViolet|Brown|BurlyWood|CadetBlue|Chartreuse|Chocolate|Coral|CornflowerBlue|Cornsilk|Crimson|Cyan|DarkBlue|DarkCyan|DarkGoldenRod|DarkGr[ae]y|DarkGreen|DarkKhaki|DarkMagenta|DarkOliveGreen|DarkOrange|DarkOrchid|DarkRed|DarkSalmon|DarkSeaGreen|DarkSlateBlue|DarkSlateGr[ae]y|DarkTurquoise|DarkViolet|DeepPink|DeepSkyBlue|DimGr[ae]y|DodgerBlue|FireBrick|FloralWhite|ForestGreen|Fuchsia|Gainsboro|GhostWhite|Gold|GoldenRod|Gr[ae]y|Green|GreenYellow|HoneyDew|HotPink|IndianRed|Indigo|Ivory|Khaki|Lavender|LavenderBlush|LawnGreen|LemonChiffon|LightBlue|LightCoral|LightCyan|LightGoldenRodYellow|LightGr[ae]y|LightGreen|LightPink|LightSalmon|LightSeaGreen|LightSkyBlue|LightSlateGr[ae]y|LightSteelBlue|LightYellow|Lime|LimeGreen|Linen|Magenta|Maroon|MediumAquaMarine|MediumBlue|MediumOrchid|MediumPurple|MediumSeaGreen|MediumSlateBlue|MediumSpringGreen|MediumTurquoise|MediumVioletRed|MidnightBlue|MintCream|MistyRose|Moccasin|NavajoWhite|Navy|OldLace|Olive|OliveDrab|Orange|OrangeRed|Orchid|PaleGoldenRod|PaleGreen|PaleTurquoise|PaleVioletRed|PapayaWhip|PeachPuff|Peru|Pink|Plum|PowderBlue|Purple|Red|RosyBrown|RoyalBlue|SaddleBrown|Salmon|SandyBrown|SeaGreen|SeaShell|Sienna|Silver|SkyBlue|SlateBlue|SlateGr[ae]y|Snow|SpringGreen|SteelBlue|Tan|Teal|Thistle|Tomato|Transparent|Turquoise|Violet|Wheat|White|WhiteSmoke|Yellow|YellowGreen)\b/i,
				{
					pattern:
						/\b(?:hsl|rgb)\(\s*\d{1,3}\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*\)\B|\b(?:hsl|rgb)a\(\s*\d{1,3}\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*,\s*(?:0|0?\.\d+|1)\s*\)\B/i,
					inside: {
						'unit': unit,
						'number': number,
						'function': /[\w-]+(?=\()/,
						'punctuation': /[(),]/,
					},
				},
			],
			'entity': /\\[\da-f]{1,8}/i,
			'unit': unit,
			'boolean': /\b(?:false|true)\b/,
			'operator': [
				// We want non-word chars around "-" because it is
				// accepted in property names.
				/~|[+!\/%<>?=]=?|[-:]=|\*[*=]?|\.{2,3}|&&|\|\||\B-\B|\b(?:and|in|is(?: a| defined| not|nt)?|not|or)\b/,
			],
			'number': number,
			'punctuation': /[{}()\[\];:,]/,
		});

		/** @type {Grammar} */ (
			/** @type {GrammarToken} */ (inside['interpolation']).inside
		).$rest = inside;
		/** @type {Grammar} */ (/** @type {GrammarToken} */ (inside['func']).inside).$rest = inside;

		return /** @type {Grammar} */ ({
			'atrule-declaration': {
				pattern: /(^[ \t]*)@.+/m,
				lookbehind: true,
				inside: {
					'atrule': /^@[\w-]+/,
					$rest: inside,
				},
			},
			'variable-declaration': {
				pattern: /(^[ \t]*)[\w$-]+\s*.?=[ \t]*(?:\{[^{}]*\}|\S.*|$)/m,
				lookbehind: true,
				inside: {
					'variable': /^\S+/,
					$rest: inside,
				},
			},

			'statement': {
				pattern: /(^[ \t]*)(?:else|for|if|return|unless)[ \t].+/m,
				lookbehind: true,
				inside: {
					'keyword': /^\S+/,
					$rest: inside,
				},
			},

			// A property/value pair cannot end with a comma or a brace
			// It cannot have indented content unless it ended with a semicolon
			'property-declaration': {
				pattern:
					/((?:^|\{)([ \t]*))(?:[\w-]|\{[^{}\r\n]+\})+(?:\s*:\s*|[ \t]+)(?!\s)[^{\r\n]*(?:;|[^{\r\n,]$(?!(?:\r?\n|\r)(?:\{|\2[ \t])))/m,
				lookbehind: true,
				inside: {
					'property': {
						pattern: /^[^\s:]+/,
						inside: {
							'interpolation': inside.interpolation,
						},
					},
					$rest: inside,
				},
			},

			// Before `selector`, which would take the first line of the comment as a selector.
			// A comment that ends on its first line can be part of a selector: `a\n/* b */\n  color red`
			'multiline-comment': {
				pattern: /(^[ \t]*)\/\*(?!.*\*\/)[\s\S]*?(?:\*\/|(?![\s\S]))/m,
				lookbehind: true,
				greedy: true,
				alias: 'comment',
			},

			// A selector can contain parentheses only as part of a pseudo-element
			// It can span multiple lines.
			// It must end with a comma or an accolade or have indented content.
			// It starts only at the first of several lines with the same indent: `a\nb\nc`.
			// A later line matches only when the first one does, so trying it again rescans the rest of the run.
			'selector': {
				pattern:
					/(^[ \t]*)(?=\S)(?<!^\1(?=\S)(?:[^{}\r\n:()]|::?[\w-]+(?:\([^)\r\n]*\)|(?![\w-]))|\{[^{}\r\n]+\})+(?:\r?\n|\r)\1)(?:(?:[^{}\r\n:()]|::?[\w-]+(?:\([^)\r\n]*\)|(?![\w-]))|\{[^{}\r\n]+\})+)(?:(?:\r?\n|\r)(?:\1(?:(?=\S)(?:[^{}\r\n:()]|::?[\w-]+(?:\([^)\r\n]*\)|(?![\w-]))|\{[^{}\r\n]+\})+)))*(?:,$|\{|(?=(?:\r?\n|\r)(?:\{|\1[ \t])))/m,
				lookbehind: true,
				inside: {
					'comment': inside.comment, // before `interpolation`, so the comment prefix sees whole strings: `[a='{b}'] /* it's */`
					'interpolation': inside.interpolation,
					'punctuation': /[{},]/,
				},
			},

			// At the top level, a call takes the rest of its line,
			// so the operators and numbers after it get highlighted: `foo(1) + bar(2) 10px`.
			// The prefix skips strings and comments, so a call never starts inside one: `"a()" b(1)`.
			// A line with no quote, `\` or comment needs no such walk: `a x/y b(1)`.
			// The walk takes at most 10 000 steps, each a string, a comment, a `\` escape or a `/`, so a huge line does not overflow the regex stack.
			'func': {
				pattern: RegExp(
					'(^(?![^\\r\\n]*?' +
						special +
						')[^\\r\\n]*?|^(?=[^\\r\\n]*?' +
						special +
						')(?:[^"\'\\\\\\r\\n/]*(?:' +
						string +
						'|\\\\.|\\/(?![*/])|' +
						closedComment +
						')){0,10000}?[^"\'\\\\\\r\\n/]*?)' +
						/** @type {GrammarToken} */ (inside['func']).pattern.source +
						'.*',
					'm'
				),
				lookbehind: true,
				inside: /** @type {GrammarToken} */ (inside['func']).inside,
			},
			'string': inside.string,
			'comment': {
				pattern: /(^|[^\\])(?:\/\*[\s\S]*?(?:\*\/|$)|\/\/.*)/,
				lookbehind: true,
				greedy: true,
			},
			'interpolation': inside.interpolation,
			'punctuation': /[{}()\[\];:.]/,
		});
	},
};

/**
 * @typedef {import('../types.d.ts').Grammar} Grammar
 * @typedef {import('../types.d.ts').GrammarToken} GrammarToken
 */
