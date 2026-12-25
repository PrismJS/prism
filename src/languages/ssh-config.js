/** @type {import('../types.d.ts').LanguageProto<'ssh-config'>} */
export default {
	id: 'ssh-config',
	alias: ['sshconfig', 'ssh_config', 'sshd_config'],
	grammar () {
		// https://man.openbsd.org/ssh_config
		// https://man.openbsd.org/sshd_config

		const variable = [
			/\$\{[^\s"}]+\}|%%|%[CHKLTdfhijklnprtu]/,
			{
				pattern: /([\t "=])~(?=$|[\t "/])/,
				lookbehind: true,
			},
		];

		const string = {
			pattern: /"[^"\r\n]*"/,
			greedy: true,
			inside: {
				'variable': variable,
			},
		};

		return {
			'comment': {
				pattern: /(^[ \t]*)#.*/m,
				lookbehind: true,
				greedy: true,
			},
			'host-section': {
				pattern: /(^[ \t]*)host(?=[ \t=]).*/im,
				lookbehind: true,
				greedy: true,
				inside: {
					'keyword': /^host/i,
					'string': string,
					'variable': variable,
					'operator': /[!*?]/,
					'punctuation': /=/,
				},
			},
			'match-section': {
				pattern: /(^[ \t]*)match(?=[ \t=]).*/im,
				lookbehind: true,
				greedy: true,
				inside: {
					'keyword': /^match/i,
					'string': string,
					'property': {
						pattern:
							/([\t =])(?:address|all|canonical|exec|final|group|host|localaddress|localport|localuser|originalhost|rdomain|tagged|user)(?=$|[\t =])/i,
						lookbehind: true,
					},
					'variable': variable,
					'operator': /[!*?]/,
					'punctuation': /=/,
				},
			},
			'directive': {
				pattern: /(^[ \t]*)[a-z][a-z\d]*(?=[ \t=]).*/im,
				lookbehind: true,
				greedy: true,
				inside: {
					'property': /^[a-z][a-z\d]*/i,
					'string': string,
					'variable': variable,
					'boolean': {
						pattern: /([\t =])(?:no|yes)(?=$|[\t ])/i,
						lookbehind: true,
					},
					'number': {
						pattern: /([\t =])\d+(?=$|[\t ])/,
						lookbehind: true,
					},
					'punctuation': /=/,
				},
			},
		};
	},
};
