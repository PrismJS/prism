/** @type {import('../types.d.ts').LanguageProto<'fish'>} */
export default {
	id: 'fish',
	grammar () {
		// https://fishshell.com/docs/current/language.html

		// Not after an odd number of backslashes
		const unescaped = /(?<!(?<!\\)(?:\\\\)*\\)/.source;

		// A word ends at whitespace, `;`, `|`, `&`, a redirection or `)`.
		const wordEnd = /(?![^\s;|&)<>])/.source;

		// `&` at the start of a word, as in `&&` and `|&`, or at its end.
		// Inside a word it is plain text.
		const ampersand = /(?<![^\s;|&(])&|&(?![^\s;|&<>])/.source;

		// A statement starts on a new line, or after `;`, `|`, `&` or `(`.
		const statementStart = `(?:^|${unescaped}(?:\\r\\n?|(?<!\\r)\\n|[;|(]|${ampersand}))[ \\t]*`;

		// A command is the first word of a statement. Before it can come keywords that take
		// a statement (`if not`), variable overrides (`LC_ALL=C sort`) and the `{` of a compound
		// statement. `else if not command git` has 4 of them; a limit keeps the pattern linear.
		const commandPrefix =
			/(?:(?:and|begin|builtin|command|else|exec|if|not|or|time|while|!|\w+=[^\s;|&()<>=]*)[ \t]+|\{[ \t]*){0,4}/
				.source;

		/**
		 * The position of a command, or of what follows the given words of a statement.
		 *
		 * @param {string} [words]
		 */
		function commandPosition (words = '') {
			// The lookahead comes first, so that the lookbehind is not tried inside indentation.
			return `(?!\\s)(?<=${statementStart}${commandPrefix}${words})`;
		}

		const singleQuoted = /'(?:[^'\\]|\\[\s\S])*'/;
		const quoted = `${singleQuoted.source}|${/"(?:[^"\\]|\\[\s\S])*"/.source}`;

		/**
		 * A pair of brackets that can contain quoted text, escaped characters and itself.
		 * This supports 2 levels.
		 *
		 * @param {string} open
		 * @param {string} close
		 * @param {string} [except] Other characters it cannot contain
		 */
		function nested (open, close, except = '') {
			const source = `${open}(?:[^${open}${close}${except}'"\\\\]|\\\\[\\s\\S]|${quoted}|<self>)*${close}`;
			return source
				.replace(/<self>/g, () => source)
				.replace(/<self>/g, () => /[^\s\S]/.source);
		}

		const parentheses = nested('\\(', '\\)');

		const entity = {
			// https://fishshell.com/docs/current/language.html#escaping-characters
			pattern:
				/\\(?:[0-7]{1,3}|c[a-zA-Z]|[xX][\da-fA-F]{1,2}|u[\da-fA-F]{1,4}|U[\da-fA-F]{1,8}|[^\r\n])/,
			greedy: true,
		};

		const variable = {
			// The lookbehind tries a run of `$` only once. An escaped `$` is not part of the run.
			pattern: RegExp(`(?<!${unescaped}\\$)\\$+\\w+`),
			greedy: true,
		};

		/**
		 * The index of a list: `$PATH[-1..1]`, `(seq 10)[2 4]`, `set -e argv[1]`
		 *
		 * @param {string} list What comes right before the index
		 */
		function index (list) {
			return {
				// The lookahead comes first, so that the lookbehind is tried only at a `[`.
				pattern: RegExp(`(?=\\[)(?<=${list})(?:\\[[\\w$ \\t.-]*\\])+`),
				greedy: true,
				inside: {
					'variable': variable,
					'number': /(?<![\w$])-?\d+\b/,
					'operator': /\.\./,
					'punctuation': /[[\]]/,
				},
			};
		}

		// Both kinds of quotes are one pattern, so that a quote of one kind inside the other
		// starts no string. The lookbehind skips escaped quotes, which start no string either.
		const string = {
			pattern: RegExp(
				`${unescaped}(?:${singleQuoted.source}|"(?:[^"\\\\$]|\\\\[\\s\\S]|\\$(?!\\()|\\$${parentheses})*")`
			),
			greedy: true,
			inside: {
				// Double quotes expand variables and `$(…)`, but not `(…)`.
				'double-quoted': {
					pattern: /^"[\s\S]+/,
					inside: {
						'entity': {
							pattern: /\\(?:["$\\]|\r\n?|\n)/,
							greedy: true,
						},
						'interpolation': {
							pattern: RegExp(`\\$${parentheses}`),
							greedy: true,
							inside: 'fish',
						},
						'variable': variable,
						'index': index(`${unescaped}\\$\\w+`),
					},
				},
				// In single quotes, only `\'` and `\\` are escapes.
				'entity': /\\['\\]/,
			},
		};

		const listIndex = index(/[\w)]/.source);

		return {
			'shebang': {
				pattern: /^#!.*/,
				greedy: true,
				alias: 'important',
			},
			'entity': entity,
			'comment': {
				// `#` starts a comment only at the start of a word.
				pattern: RegExp(`(?<=^|[\\r\\n]|${unescaped}[ \\t;|&(])#.*`),
				greedy: true,
			},
			'string': string,
			'variable': variable,
			'index': listIndex,
			// https://fishshell.com/docs/current/language.html#brace-expansion
			'brace-expansion': {
				pattern: RegExp(nested('\\{', '\\}', '\\s')),
				greedy: true,
				inside: {
					'entity': entity,
					'string': string,
					'variable': variable,
					'index': listIndex,
					'punctuation': /[{},]/,
				},
			},
			'keyword': [
				{
					// `builtin -n` and `command -q git` are commands.
					pattern: RegExp(
						commandPosition() +
							/(?:and|begin|(?:builtin|command|exec)(?![ \t]+-)|case|else|end|for|function|if|not|or|switch|time|while)/
								.source +
							wordEnd
					),
					greedy: true,
				},
				{
					pattern: RegExp(commandPosition(/for[ \t]+\w+[ \t]+/.source) + 'in' + wordEnd),
					greedy: true,
				},
			],
			// $ builtin --names
			// - the keywords above, `false` and `true`.
			'builtin': {
				pattern: RegExp(
					commandPosition() +
						/(?:\.|:|\[|_|abbr|argparse|bg|bind|block|break|breakpoint|builtin|cd|command|commandline|complete|contains|continue|count|disown|echo|emit|eval|exec|exit|fg|fish_indent|fish_key_reader|functions|history|jobs|math|path|printf|pwd|random|read|realpath|return|set|set_color|source|status|string|test|type|ulimit|wait)/
							.source +
						wordEnd
				),
				greedy: true,
				// Alias added to make those easier to distinguish from strings.
				alias: 'class-name',
			},
			'boolean': {
				pattern: RegExp(/(?<![^\s;|&(])(?:false|true)/.source + wordEnd),
				greedy: true,
			},
			'function-name': {
				pattern: RegExp(
					commandPosition(/function[ \t]+/.source) + /(?!-)[^\s;|&()<>]+/.source
				),
				greedy: true,
				alias: 'function',
			},
			'function': {
				pattern: RegExp(
					commandPosition() + /(?![-#!])[^\s;|&()<>{}'"$\\*=,]+/.source + wordEnd
				),
				greedy: true,
			},
			// Options. A lone `--` ends them, so the word after it is not one.
			// The lookahead comes first, so that the lookbehind is tried only at a `-`.
			'parameter': {
				pattern: /(?=-)(?<![^\s(]|(?<![^\s(])--[ \t]+)-(?:-[\w-]*|[\w?][\w-]*)/,
				greedy: true,
				alias: 'variable',
			},
			'number': {
				pattern: /(?<![^\s=])(?:0x[\da-f]+|\d+(?:\.\d+)?)(?![^\s);|&])/i,
				greedy: true,
			},
			'operator': [
				{
					// https://fishshell.com/docs/current/language.html#input-output-redirection
					pattern:
						/(?:(?<![^\s;|&(])\d+)?(?:>>?(?:[|?]|&(?:\d+|-)?)?|<(?:\?|&(?:\d+|-)?)?)|&>>?\??/,
					greedy: true,
					inside: {
						'file-descriptor': {
							pattern: /^\d+|(?<=&)(?:\d+|-)/,
							alias: 'important',
						},
					},
				},
				{
					// `!` negates a command, `~` is the home directory.
					pattern: RegExp(`${commandPosition()}!(?=[ \\t])|(?<!\\S)~`),
					greedy: true,
				},
				{
					pattern: RegExp(`${/&&|\|[|&]?|&\||\*\*?/.source}|${ampersand}`),
					greedy: true,
				},
			],
			'punctuation': /\$?\(|[)[\]{};]|\\$/m,
		};
	},
};
