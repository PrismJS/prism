import registry from '../registry.js';
import { insertBefore } from '../util/language-util.js';
import markup from './markup.js';
import php from './php.js';

/** @type {import('../types.d.ts').LanguageProto<'latte'>} */
const Self = {
	id: 'latte',
	require: [markup, php],
	grammar ({ extend }) {
		// Latte reads the first argument of some tags as a string without quotes:
		// `{link Post:show}` is `{link 'Post:show'}`, but `$x`, `Foo::BAR` and `123` stay PHP
		// https://github.com/nette/latte/blob/v3.1.11/src/Latte/Compiler/TagLexer.php#L81-L95
		// Without `colon` (`{input}`, `{label}`, `{control}`, `n:name`), the string ends at `:`: `{input sex:m}`
		const unquotedString = (/** @type {boolean} */ colon) =>
			/(?![-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?(?![\w./@#!:-]))(?:[\w.@#!-]|\/(?!\})<name>)+(?=\s+[!"'$(\[{,\\|~\w-]|[,|]<end>|\s*\/?\}?$)/.source
				.replace('<name>', colon ? '|:(?!:)' : '')
				.replace('<end>', colon ? '' : '|:(?!:)');
		// `block` in `{include block foo}` and `none` in `{layout none}` are not names
		const modifier = /(?:(?:block|detached|file|local|scope)\s+)?/.source;
		const notModifier = /(?!(?:block|detached|file|local|scope)\s+[^\s}]|(?:auto|none)\s*\})/
			.source;

		const attrValue = {
			'punctuation': [
				/^=/,
				{
					pattern: /^(\s*)["']|["']$/,
					lookbehind: true,
				},
			],
			'php': {
				pattern: /\S(?:[\s\S]*\S)?/,
				inside: 'php',
			},
		};

		const markupLatte = extend('markup', {});
		const tag = /** @type {GrammarToken & { inside: Grammar }} */ (markupLatte.tag);
		insertBefore(tag.inside, 'attr-value', {
			'n-attr': {
				pattern: /n:[\w-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s'">=]+))?/,
				inside: {
					// Before `attr-name`, so that the lookbehind still sees the name
					'attr-value': [
						{
							pattern:
								/(?<=^n:(?:inner-|tag-)?(?:block|define|formContainer|href|ifset|repeater|repeater-add|snippet|snippetArea)\s*)=[\s\S]+/,
							inside: {
								'punctuation': attrValue.punctuation,
								'unquoted-string': {
									pattern: RegExp(
										'(?<=^\\s*' +
											modifier +
											')' +
											notModifier +
											unquotedString(true)
									),
									alias: 'string',
								},
								'php': attrValue.php,
							},
						},
						{
							pattern: /(?<=^n:name\s*)=[\s\S]+/,
							inside: {
								'punctuation': attrValue.punctuation,
								'unquoted-string': [
									{
										pattern: RegExp(
											/(?<=^\s*[^\s:,]+:)(?!:)/.source + unquotedString(true)
										),
										alias: 'string',
									},
									{
										pattern: RegExp(/(?<=^\s*)/.source + unquotedString(false)),
										alias: 'string',
									},
								],
								'php': attrValue.php,
							},
						},
						{
							pattern: /=[\s\S]+/,
							inside: attrValue,
						},
					],
					'attr-name': {
						pattern: /^[^\s=]+/,
						alias: 'important',
					},
				},
			},
		});

		return {
			'latte-comment': {
				pattern: /\{\*[\s\S]*?\*\}/,
				greedy: true,
				alias: 'comment',
			},
			'latte': {
				pattern:
					/\{[^'"\s{}*](?:[^"'/{}]|\/(?![*/])|("|')(?:\\[\s\S]|(?!\1)[^\\])*\1|\/\*(?:[^*]|\*(?!\/))*\*\/)*\}/,
				greedy: true,
				inside: {
					// Before `latte-tag`, so that the lookbehind still sees the tag name
					'unquoted-string': [
						// `m` in `{input sex:m}`, first, while the lookbehind still sees `sex`
						{
							pattern: RegExp(
								/(?<=^\{(?:input|label)\s+[^\s:,}]+:)(?!:)/.source +
									unquotedString(true)
							),
							alias: 'string',
						},
						{
							pattern: RegExp(
								'(?<=' +
									/^\{(?:_(?!_)\s*|(?:block|define|elseifset|embed|extends|form|formClassPrint|formContainer|formContext|formPrint|ifset|import|include|inputError|layout|link|linkBase|plink|repeater|sandbox|snippet|snippetArea)\s+)/
										.source +
									modifier +
									')' +
									notModifier +
									unquotedString(true)
							),
							alias: 'string',
						},
						{
							pattern: RegExp(
								/(?<=^\{(?:control|input|label)\s+)/.source + unquotedString(false)
							),
							alias: 'string',
						},
					],
					'latte-tag': {
						// https://latte.nette.org/en/tags
						pattern: /(^\{(?:\/(?=[a-z]))?)(?:[=_]|[a-z]\w*\b(?!\())/i,
						lookbehind: true,
						alias: 'important',
					},
					'delimiter': {
						pattern: /^\{\/?|\}$/,
						alias: 'punctuation',
					},
					'php': {
						pattern: /\S(?:[\s\S]*\S)?/,
						alias: 'language-php',
						inside: 'php',
					},
				},
			},
			$inner: markupLatte,
		};
	},
};

export default Self;

registry.add(Self);

/**
 * @typedef {import('../types.d.ts').Grammar} Grammar
 * @typedef {import('../types.d.ts').GrammarToken} GrammarToken
 */
