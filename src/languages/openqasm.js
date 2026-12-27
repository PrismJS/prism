/** @type {import('../types.d.ts').LanguageProto<'openqasm'>} */
export default {
	id: 'openqasm',
	alias: 'qasm',
	grammar () {
		// https://qiskit.github.io/openqasm/grammar/index.html

		return {
			'comment': /\/\*[\s\S]*?\*\/|\/\/.*/,
			'string': {
				pattern: /"[^"\r\n\t]*"|'[^'\r\n\t]*'/,
				greedy: true,
			},

			'keyword':
				/\b(?:CX|OPENQASM|U|barrier|boxas|boxto|break|const|continue|ctrl|def|defcal|defcalgrammar|delay|else|end|for|gate|gphase|if|in|include|inv|kernel|lengthof|let|measure|pow|reset|return|rotary|stretchinf|while)\b|#pragma\b/,
			'class-name':
				/\b(?:angle|bit|bool|creg|fixed|float|int|length|qreg|qubit|stretch|uint)\b/,
			'function': /\b(?:cos|exp|ln|popcount|rotl|rotr|sin|sqrt|tan)\b(?=\s*\()/,

			'constant': /\b(?:euler|pi|tau)\b|π|𝜏|ℇ/,
			'number': {
				pattern:
					/(^|[^.\w$])(?:0b[01]+(?:_[01]+)*|0o[0-7]+(?:_[0-7]+)*|0x[\da-f]+(?:_[\da-f]+)*|(?:\d+(?:_\d+)*(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:dt|ns|us|µs|ms|s)?)/i,
				lookbehind: true,
			},
			'operator': /->|>>=?|<<=?|&&|\|\||\+\+|--|[!=<>&|~^+\-*/%]=?|@/,
			'punctuation': /[(){}\[\];,:.]/,
		};
	},
};
