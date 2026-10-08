import registry from '../registry.js';
import jsx from './jsx.js';
import typescript from './typescript.js';

/** @type {import('../types.d.ts').LanguageProto<'tsx'>} */
const Self = {
	id: 'tsx',
	base: jsx,
	require: typescript,
	grammar ({ base, languages }) {
		const tag = /** @type {import('../types.d.ts').GrammarToken} */ (base.tag);

		const {
			decorator,
			'generic-function': genericFunction,
			...typescript
		} = /** @type {import('../types.d.ts').GrammarTokens} */ (languages.typescript);

		return {
			...typescript,
			$insertBefore: {
				'function': { 'decorator': decorator, 'generic-function': genericFunction },
			},
			// doesn't work with TS because TS is too complex
			$delete: ['parameter', 'literal-property'],
			$merge: {
				// This will prevent collisions between TSX tags and TS generic types.
				// Idea by https://github.com/karlhorky
				// Discussion: https://github.com/PrismJS/prism/issues/2594#issuecomment-710666928
				'tag': {
					pattern: RegExp(
						/(^|[^\w$]|(?=<\/))/.source + '(?:' + tag.pattern.source + ')',
						tag.pattern.flags
					),
					lookbehind: true,
				},
			},
		};
	},
};

export default Self;

registry.add(Self);
