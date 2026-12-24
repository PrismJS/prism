import registry from '../registry.js';

/** @type {import('../types.d.ts').LanguageProto<'lean'>} */
const Self = {
	id: 'lean',
	optional: 'markdown',
	grammar () {
		// Lean 4: https://lean-lang.org/doc/reference/latest/

		// https://lean-lang.org/doc/reference/latest/Source-Files-and-Modules/#keywords-and-identifiers
		const letter =
			/[A-Za-z_\xC0-\xD6\xD8-\xF6\xF8-\u017F\u0391-\u039F\u03A1\u03A4-\u03A9\u03B1-\u03BA\u03BC-\u03FB\u1F00-\u1FFE\u2100-\u214F]|\uD835[\uDC9C-\uDD9F]/
				.source;
		const rest = /[\d'!?\u1D62-\u1D6A\u2080-\u2089\u2090-\u209C\u2C7C]/.source;
		const part = `(?:«[^»]*»|(?:${letter})(?:${letter}|${rest})*)`;
		const name = `${part}(?:\\.${part})*`;

		let blockComment = /\/-(?:[^-/]|-(?!\/)|\/(?!-)|<self>)*-\//.source;
		for (let i = 0; i < 2; i++) {
			// Block comments nest; this supports 4 levels.
			blockComment = blockComment.replace(/<self>/g, () => blockComment);
		}
		blockComment = blockComment.replace(/<self>/g, () => /[^\s\S]/.source);

		const string = /"(?:[^"\\]|\\[\s\S])*"/;

		// The text of a doc comment is Markdown:
		// https://lean-lang.org/doc/reference/latest/Definitions/Modifiers/
		// A `/--` doc comment before `#guard_msgs` holds its expected output, which is plain text.
		const docComment = {
			pattern: RegExp(`(?=/-!)${blockComment}|(?=/--)${blockComment}(?!\\s*#guard_msgs\\b)`),
			greedy: true,
			alias: 'comment',
			inside: {
				'language-markdown': {
					pattern: /(?<=^\/-[-!])[\s\S]+(?=-\/$)/,
					inside: 'markdown',
				},
			},
		};

		// `alias` and `lemma` come from Mathlib.
		const keyword = `(?:${/Prop|Sort|Type|abbrev|alias|assert!|at|attribute|axiom|break|by\??|calc|catch|class|coinductive|coinductive_fixpoint|continue|dbg_trace|debug_assert!|declare_syntax_cat|decreasing_by|def|deriving|do|elab|elab_rules|else|end|example|exists|export|extends|finally|for|forall|from|fun|generalizing|have|haveI|hiding|if|import|in|include|inductive|inductive_fixpoint|infix|infixl|infixr|initialize|instance|lemma|let(?:\s+rec)?|letI|local|macro|macro_rules|match|meta|mut|mutual|namespace|nofun|nomatch|noncomputable|nonrec|notation|omit|opaque|open|panic!|partial|partial_fixpoint|postfix|prefix|prelude|private|protected|public|renaming|repeat|return|scoped|section|set_option|show|structure|suffices|syntax|termination_by\??|then|theorem|try|universe|unless|unreachable!|unsafe|until|using!?|variable|where|while|with/.source})(?!${letter}|${rest})`;

		return {
			'doc-comment': docComment,
			'comment': {
				pattern: RegExp(`${blockComment}|--.*`),
				greedy: true,
			},
			'interpolated-string': {
				// A qualified name, such as `Macro.throwError`, is a function, not the `throwError` syntax
				pattern:
					/(?:\b[fms]!|(?<=(?<!\.)\b(?:dbg_trace|println!|throwError)\s*|\btrace\[[^\]\s]+\]\s*|(?<!\.)\b(?:logNamedError|logNamedWarning|throwErrorAt|throwNamedError)\s+[^\s"]+\s+))"(?:[^"\\{]|\\[\s\S]|\{[^{}]*\})*"/,
				greedy: true,
				inside: {
					'interpolation': {
						// `\{` is an escaped brace
						pattern: /(?<=(?:^|[^\\])(?:\\\\)*)\{[^{}]*\}/,
						inside: {
							'interpolation-punctuation': {
								pattern: /^\{|\}$/,
								alias: 'punctuation',
							},
							'expression': {
								pattern: /[\s\S]+/,
								inside: 'lean',
							},
						},
					},
					'string': /[\s\S]+/,
				},
			},
			'string': {
				pattern: RegExp(`${string.source}|\\br(#*)"(?:[^"]|"(?!\\1))*"\\1`),
				greedy: true,
			},
			'char': {
				// `x'` is a name, so the quote after it starts no character.
				pattern: RegExp(
					`(?<!${letter}|${rest})'(?:[^'\\\\]|\\\\(?:x[\\da-fA-F]{2}|u[\\da-fA-F]{4}|.))'`
				),
				greedy: true,
				alias: 'string',
			},
			'attribute': {
				pattern: RegExp(
					`(?:@|(?<=\\battribute\\s+))\\[(?:[^[\\]"/]|\\/(?!-)|${string.source}|${blockComment}|\\[[^[\\]]*\\])*\\]`
				),
				greedy: true,
				alias: 'attr-name',
				inside: {
					'doc-comment': docComment,
					'comment': RegExp(blockComment),
					'string': string,
					'punctuation': /^@?\[|\]$/,
				},
			},
			// A name literal, such as ``Nat.add
			'symbol': RegExp(`\`\`?${name}`),
			'class-name': {
				pattern: RegExp(
					`(\\b(?:class(?:\\s+abbrev)?|coinductive|inductive|structure)\\s+)(?!${keyword})${name}`
				),
				lookbehind: true, // native `(?<=…)` is 4.8 times slower
			},
			// `deriving instance Repr for Foo` names no instance.
			'function': {
				pattern: RegExp(
					`(\\b(?:abbrev|alias|axiom|def|(?<!\\bderiving\\s+)instance(?:\\s*\\([^()]*\\))?|lemma|let\\s+rec|opaque|theorem)\\s+)(?!${keyword})${name}`
				),
				lookbehind: true, // native `(?<=…)` is 2.2 times slower
			},
			'important': /\b(?:admit|sorry)\b/,
			'keyword': [
				// `Command.instance` and `x.end` are names, not keywords.
				RegExp(`(?<!\\.)\\b${keyword}`),
				// Not the `#[…]` array, the `#v[…]` vector, or the width in `0#w`
				/(?<!\w)#[a-z][a-z_]*!?(?![\w[])/,
				/[λ∀]|∃!?|Σ'?/,
				// The module header; `{ module := m }` is a field.
				/^module\b/m,
			],
			'boolean': /\b(?:false|true)\b/,
			// `h.1` is a projection, `1...5` a range.
			'number': RegExp(
				`(?<!${letter}|${rest}|[^.]\\.)` +
					/(?:0[bB](?:_*[01])+|0[oO](?:_*[0-7])+|0[xX](?:_*[\da-fA-F])+|\d(?:_*\d)*(?:\.\d(?:_*\d)*)?(?:[eE][+-]?\d(?:_*\d)*)?)\b/
						.source
			),
			'operator': [
				// `!b` and `xs[i]!`; `get!` is a name, `![1, 2]` a vector
				RegExp(`(?<!${letter}|${rest})!(?:=|(?!\\[))`),
				/:=|::|<;>|\.{2,3}|[-+*/%^&|<>=~$]+|[←→↔↦∘×∧∨¬≠≤≥∣∈∉⊆⊂⊇⊃∪∩•≈≍▸⊕↑⇑↥\\]|⁻¹/,
			],
			'punctuation': /[()[\]{}⟨⟩⦃⦄‹›,;:·]/,
		};
	},
};

export default Self;

registry.add(Self);
