import clike from './clike.js';

// Brackets nest, and the `>` of `->` and `:>` closes nothing.
// Keywords that can't be in a type, and numbers outside of units of measure, are only in comparisons.
const typeArgument =
	/(?!\b(?:(?!1\s*[/>])\d|(?:begin|do|done|elif|else|end|endif|for|fun|function|if|in|let|match|of|then|type|use|while|with(?!\s+[gs]et\b))\b))[\w\s,.*#]|'(?!.')|->|:>|:(?![:=>])|\/(?!\/)|\^(?:-?\d|\(-?\d+\/\d+\)|(?=[a-zA-Z_]))|\|(?=\s*null\b)|\[[\s,]*\]|\[<[\w\s.;()]+>\]|\(\s*[-+*/%<>=&|^~.!@]+\s*\)/
		.source;
let typeArguments = typeArgument;
for (let i = 0; i < 3; i++) {
	typeArguments =
		`${typeArgument}|` +
		/(?<=[\w'])<(?:<self>)+>|\((?!\*|\s*[-+*/%<>=&|^~.!@]+\s*\))(?:<self>)*\)|\{\|(?:<self>|;)*\|\}/.source.replace(
			/<self>/g,
			() => typeArguments
		);
}

/** @type {import('../types.d.ts').LanguageProto<'fsharp'>} */
export default {
	id: 'fsharp',
	base: clike,
	optional: 'xml-doc',
	grammar ({ getOptionalLanguage }) {
		return {
			'comment': [
				{
					pattern: /(^|[^\\])\(\*(?!\))[\s\S]*?\*\)/,
					lookbehind: true,
					greedy: true,
				},
				{
					pattern: /(^|[^\\:])\/\/.*/,
					lookbehind: true,
					greedy: true,
				},
			],
			'string': {
				pattern: /(?:"""[\s\S]*?"""|@"(?:""|[^"])*"|"(?:\\[\s\S]|[^\\"])*")B?/,
				greedy: true,
			},
			'class-name': {
				pattern:
					/(\b(?:exception|inherit|interface|new|of|type)\s+|\w\s*:\s*|\s:\??>\s*)[.\w]+\b(?:\s*(?:->|\*)\s*[.\w]+\b)*(?!\s*[:.])/,
				lookbehind: true,
				inside: {
					'operator': /->|\*/,
					'punctuation': /\./,
				},
			},
			'keyword':
				/\b(?:let|return|use|yield)(?:!\B|\b)|\b(?:abstract|and|as|asr|assert|atomic|base|begin|break|checked|class|component|const|constraint|constructor|continue|default|delegate|do|done|downcast|downto|eager|elif|else|end|event|exception|extern|external|false|finally|fixed|for|fun|function|functor|global|if|in|include|inherit|inline|interface|internal|land|lazy|lor|lsl|lsr|lxor|match|member|method|mixin|mod|module|mutable|namespace|new|not|null|object|of|open|or|override|parallel|private|process|protected|public|pure|rec|sealed|select|sig|static|struct|tailcall|then|to|trait|true|try|type|upcast|val|virtual|void|volatile|when|while|with)\b/,
			'number': [
				/\b0(?:x[\da-f_]+|o[0-7_]+|b[01_]+)(?:u?[lnsy]?|lf)\b/i,
				/\b\d[\d_]*(?:\.[\d_]*)?(?:e[+-]?\d[\d_]*)?[fm]?\b/i,
				/\b\d[\d_]*(?:u?[lnsy]?|[giqrz])\b/i,
			],
			'operator':
				/([<>~&^])\1\1|([*.:<>&])\2|<-|->|[!=:]=|<?\|{1,3}>?|\??(?:<=|>=|<>|[-+*/%=<>])\??|[!?^&]|~[+~-]|:>|:\?>?/,
			$insert: {
				'preprocessor': {
					$before: 'keyword',
					pattern: /(^[\t ]*)#.*/m,
					lookbehind: true,
					alias: 'property',
					inside: {
						'directive': {
							pattern: /(^#)\b(?:else|endif|if|light|line|nowarn)\b/,
							lookbehind: true,
							alias: 'keyword',
						},
					},
				},
				// Type arguments, type parameters, and units of measure
				'generics': {
					$before: 'keyword',
					// `<` has to touch the name or number before it, so that `a < b` stays a comparison.
					// Only `<'` can have a space before it, because type variables aren't compared.
					pattern: RegExp(
						/(?=<)(?:(?<=(?<![\w'])[a-zA-Z_][\w']*)<|(?<=\w[ \t]+)<(?=')|(?<=(?<![\w'.])\d[\w.]*)<(?=[^<>,]*>))/
							.source +
							/(?=\s*[\w'^#({[])(?![^\s'][^<>']*[^<>'\s][ \t]+>)/.source +
							`(?:${typeArguments})+>` +
							/(?<=[\w\s')\]}>]>)(?![\w"'=<>!~@$%&+]|-(?!>))/.source
					),
					greedy: true, // to see the string after `>` in `a<b, c>"d"`
					inside: {
						'punctuation': /^<|>$/,
						'operator': /#/, // flexible types, e.g. `seq<#seq<int>>`
						$inner: 'fsharp',
					},
				},
				'computation-expression': {
					$before: 'punctuation',
					pattern: /\b[_a-z]\w*(?=\s*\{)/i,
					alias: 'keyword',
				},
				'annotation': {
					$before: 'string',
					pattern: /\[<.+?>\]/,
					greedy: true,
					inside: {
						'punctuation': /^\[<|>\]$/,
						'class-name': {
							pattern: /^\w+$|(^|;\s*)[A-Z]\w*(?=\()/,
							lookbehind: true,
						},
						'annotation-content': {
							pattern: /[\s\S]+/,
							inside: 'fsharp',
						},
					},
				},
				'char': {
					$before: 'string',
					pattern:
						/'(?:[^\\']|\\(?:.|\d{3}|x[a-fA-F\d]{2}|u[a-fA-F\d]{4}|U[a-fA-F\d]{8}))'B?/,
					greedy: true,
				},
			},
			$insertBefore: {
				'comment': {
					'doc-comment': /** @type {import('../types.d.ts').GrammarTokens} */ (
						getOptionalLanguage('xml-doc')
					)?.slash,
				},
			},
		};
	},
};
