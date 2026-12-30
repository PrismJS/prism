/** @type {import('../types.d.ts').LanguageProto<'yaml'>} */
export default {
	id: 'yaml',
	alias: 'yml',
	grammar () {
		// https://yaml.org/spec/1.2/spec.html#c-ns-anchor-property
		// https://yaml.org/spec/1.2/spec.html#c-ns-alias-node
		const anchorOrAlias = /[*&][^\s[\]{},]+/;
		// https://yaml.org/spec/1.2/spec.html#c-ns-tag-property
		const tag =
			/!(?:<[\w\-%#;/?:@&=+$,.!~*'()[\]]+>|(?:[a-zA-Z\d-]*!)?[\w\-%#;/?:@&=+$.~*'()]+)?/;
		// https://yaml.org/spec/1.2/spec.html#c-ns-properties(n,c)
		const properties =
			'(?:' +
			tag.source +
			'(?:[ \t]+' +
			anchorOrAlias.source +
			')?|' +
			anchorOrAlias.source +
			'(?:[ \t]+' +
			tag.source +
			')?)';
		// https://yaml.org/spec/1.2.2/#69-node-properties
		// Properties and aliases only start a node, so `ls *.txt && echo hi!` stays text.
		// `^` is the start of the text left between tokens, e.g. after `!t` in `!t &a` or `"a"` in `{"a"\n:*x}`.
		const nodeStart =
			/(?:^|[\r\n\uFEFF[{,]|:[ \t]|(?:^|["'\]}])\s*:)[ \t]*(?:(?:---|[-?])[ \t]+)*/.source;
		// https://yaml.org/spec/1.2/spec.html#ns-plain(n,c)
		// This is a simplified version that doesn't support "#" and multiline keys
		// All these long scarry character classes are simplified versions of YAML's characters
		const plainKey =
			/(?:[^\s\x00-\x08\x0e-\x1f!"#%&'*,\-:>?@[\]`{|}\x7f-\x84\x86-\x9f\ud800-\udfff\ufffe\uffff]|[?:-]<PLAIN>)(?:[ \t]*(?:(?![#:])<PLAIN>|:<PLAIN>))*/.source.replace(
				/<PLAIN>/g,
				() =>
					/[^\s\x00-\x08\x0e-\x1f,[\]{}\x7f-\x84\x86-\x9f\ud800-\udfff\ufffe\uffff]/
						.source
			);
		// https://yaml.org/spec/1.2.2/#732-single-quoted-style
		// The only escape sequence in single-quoted strings is `''`.
		const string = /"(?:[^"\\\r\n]|\\.)*"|'(?:[^'\r\n]|'')*'/.source;

		/**
		 * @param {string} value
		 * @param {string} [flags]
		 * @returns {RegExp}
		 */
		function createValuePattern (value, flags) {
			flags = (flags || '').replace(/m/g, '') + 'm'; // add m flag
			const pattern =
				/(?<=(?:[:\-](?=\s)\s*|["'\]}]:\s*|[,[{]\s*)(?:\s<<prop>>[ \t]+)?)(?:<<value>>)(?=[ \t]*(?:$|,|\]|\}|(?:[\r\n]\s*)?#))/.source
					.replace(/<<prop>>/g, () => properties)
					.replace(/<<value>>/g, () => value);
			return RegExp(pattern, flags);
		}

		return {
			'scalar': {
				// The text must be deeper than the line with the `-` or `:` before the header. A header in a comment line, as in `# run: |`, has no text.
				// The comment after the header stops at `|` and `>`, so that `- |# - |# …` stays linear.
				pattern: RegExp(
					/(^([ \t]*)(?:[^ \t\r\n#].*?)??[\-:]\s+(?:<<prop>>[ \t]+)?[|>][-+\d]{0,2}[ \t]*(?:#[^|>\r\n]*)?)[\r\n]\s*^(\2[ \t]+)\S.*(?:[\r\n]\s*^\3.+)*/.source.replace(
						/<<prop>>/g,
						() => properties
					),
					'm'
				),
				lookbehind: true,
				alias: 'string',
			},
			'comment': /#.*/,
			'key': {
				pattern: RegExp(
					/((?:^|[:\-,[{\r\n?])[ \t]*(?:<<prop>>[ \t]+)?)<<key>>(?=\s*:(?:\s|$))/.source
						.replace(/<<prop>>/g, () => properties)
						.replace(/<<key>>/g, () => '(?:' + plainKey + '|' + string + ')')
				),
				lookbehind: true,
				greedy: true,
				alias: 'atrule',
			},
			'directive': {
				pattern: /(^[ \t]*)%.+/m,
				lookbehind: true,
				alias: 'important',
			},
			'datetime': {
				pattern: createValuePattern(
					/\d{4}-\d\d?-\d\d?(?:[tT]|[ \t]+)\d\d?:\d{2}:\d{2}(?:\.\d*)?(?:[ \t]*(?:Z|[-+]\d\d?(?::\d{2})?))?|\d{4}-\d{2}-\d{2}|\d\d?:[0-5]\d(?::\d{2}(?:\.\d*)?)?/
						.source
				),
				alias: 'number',
			},
			'boolean': {
				pattern: createValuePattern(/false|true/.source, 'i'),
				alias: 'important',
			},
			'null': {
				pattern: createValuePattern(/null|~/.source, 'i'),
				alias: 'important',
			},
			'string': {
				pattern: createValuePattern(string),
				greedy: true,
			},
			'number': {
				pattern: createValuePattern(
					/[+-]?(?:0x[\da-f]+|0o[0-7]+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|\.inf|\.nan)/
						.source,
					'i'
				),
			},
			'tag': RegExp(`(?<=${nodeStart}(?:${anchorOrAlias.source}[ \\t]+)?)${tag.source}`),
			'important': RegExp(`(?<=${nodeStart})${anchorOrAlias.source}`),
			// Indicators inside a plain scalar stay text, e.g. `a [b] c`, `a, b`, `x | y`, `a-b`, `hello:world`.
			// The patterns run in order, so the later ones only see what the earlier ones left as text.
			'punctuation': [
				// A flow collection only starts where a node does.
				RegExp(`(?<=${nodeStart})[[{]`),
				// `,` stays text in a block plain scalar, e.g. `k: a, b` or `- a, b`.
				// A line counts as one unless it has a `]` or `}` before any `[` or `{`, as in `{a: b, c}`, or ends with `,`.
				// Once a `,` is matched, the rest of its line no longer looks like a block plain scalar.
				{
					pattern: RegExp(
						`((?:^|[\\r\\n])(?![ \\t]*(?:[-?:][ \\t]+)+(?:[^\\s\\-?:,[\\]{}#&*!|>'"%@\`]|[-?:]\\S)(?![^\\r\\n[{]*[\\]}])(?![^\\r\\n]*,[ \\t]*(?:$|[\\r\\n])))[^\\r\\n,]*),`
					),
					lookbehind: true,
				},
				// Any `[` or `{` left at this point is text, and so is the `]` or `}` that closes it.
				/(?<!\[[^\r\n[\]{}]*)\]|(?<!\{[^\r\n[\]{}]*)\}/,
				// Block scalars and complex keys also only start where a node does.
				RegExp(`(?<=${nodeStart})(?:[|>]|\\?(?=\\s|$))`),
				/---|(?<!\S)-(?=\s|$)|:(?=\s|$)|(?<=["'\]}]):|\.\.\./,
			],
		};
	},
};
