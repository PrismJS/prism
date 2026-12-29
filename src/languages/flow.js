import { toArray } from '../util/iterables.js';
import javascript from './javascript.js';

// Brackets nest, and the `>` of `=>` closes nothing.
// Operators have to be where they can't be binary (e.g. `?T` or `+T`), and a line break can't separate two names.
const typeArgument =
	/(?!(?<=[\w$)\]}])[\r\n]\s*[\w$])[\w$\s,.]|(?<!\s):|=(?![=>])|=>|\|(?!\|)|&(?!&)|\?(?=:)|(?:\?(?![\s.?:])|[+-](?=[\w$[]))(?:(?<![\w$)\]}"']\s*.)|(?<=\bextends\s+.))|\*(?=\s*[>,])|\{\|\|\}|"[^"\\<>\r\n]*"|'[^'\\<>\r\n]*'/
		.source;
let typeArguments = typeArgument;
for (let i = 0; i < 3; i++) {
	typeArguments =
		`${typeArgument}|` +
		/(?<=[\w$])<(?:<self>)*>|\((?:<self>)*\)|\[(?:<self>)*\]|\{(?:<self>|;)*\}/.source.replace(
			/<self>/g,
			() => typeArguments
		);
}
const typeList =
	/<(?=\s*[\w$'"({[?*+|>-])(?!\S[^<>]*[^<>\s][ \t]+>)/.source + `(?:${typeArguments})*>`;

// Lowercase names and numbers in front of a parenthesis, e.g. in `f(a<b, c>(d))`, are more likely compared.
const comparison = /<<operand>(?:\s*(?:=>|[,:=|&])\s*<operand>)+\s*>\s*[(\[]/.source.replace(
	/<operand>/g,
	() =>
		/[+-]?(?!(?:any|bigint|boolean|empty|mixed|never|null|number|string|symbol|undefined|unknown|void)\b)\$?[a-z_\d][\w$.]*(?:\([^()]*\)|\[[^[\]]*\])*/
			.source
);

/** @type {import('../types.d.ts').LanguageProto<'flow'>} */
export default {
	id: 'flow',
	base: javascript,
	grammar ({ base }) {
		return {
			'keyword': [
				{
					pattern: /(^|[^$]\b)(?:Class|declare|opaque|type)\b(?!\$)/,
					lookbehind: true,
				},
				{
					pattern:
						/(^|[^$]\B)\$(?:Diff|Enum|Exact|Keys|ObjMap|PropertyType|Record|Shape|Subtype|Supertype|await)\b(?!\$)/,
					lookbehind: true,
				},
				...toArray(/** @type {import('../types.d.ts').GrammarTokens} */ (base).keyword),
			],
			$insert: {
				'type': {
					$before: 'keyword',
					pattern:
						/\b(?:[Bb]oolean|Function|[Nn]umber|[Ss]tring|[Ss]ymbol|any|mixed|null|void)\b/,
					alias: 'class-name',
				},
				'generics': {
					$before: 'function',
					pattern: RegExp(
						'(?=<)(?:' +
							// `<` has to touch the name before it, so that `a < b` stays a comparison.
							// Only the names in declarations can have a space after them.
							/(?:(?<=\b(?:class|function|interface|type)\s+[\w$]+\s*|\bfunction\s*)|(?<=(?<![\w$])[a-zA-Z_$][\w$]*)(?!<comparison>))/.source.replace(
								'<comparison>',
								() => comparison
							) +
							typeList +
							/(?![\w$<>]|=(?![>{[])|[ \t]*(?:["'`!~+-]|\/(?![/*])|\.\d)|[ \t]+(?!(?:as|extends|implements|mixins|renders|super)\b)[\w$])/
								.source +
							'|' +
							// The type parameters of a function without a name, e.g. `<T>(x: T) => T`
							/(?<=(?:^|[^\w$)\]"'`\s<]|\b(?:as|async|default|return|static)(?=\s))\s*)/
								.source +
							typeList +
							/(?=\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*(?:=>|:))/.source +
							')'
					),
					greedy: true, // to see the string after `>` in `a<b, c>"d"`
					inside: {
						'punctuation': /^<|>$/,
						$inner: 'flow',
					},
				},
				'flow-punctuation': {
					$before: 'operator',
					pattern: /\{\||\|\}/,
					alias: 'punctuation',
				},
			},
			$delete: ['parameter'],
			$merge: {
				'function-variable': {
					pattern:
						/(?!\s)[_$a-z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*(?=\s*=\s*(?:function\b|(?:\([^()]*\)(?:\s*:\s*\w+)?|(?!\s)[_$a-z\xA0-\uFFFF](?:(?!\s)[$\w\xA0-\uFFFF])*)\s*=>))/i,
				},
			},
		};
	},
};
