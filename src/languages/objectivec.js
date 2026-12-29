import c from './c.js';

/** @type {import('../types.d.ts').LanguageProto<'objectivec'>} */
export default {
	id: 'objectivec',
	base: c,
	alias: 'objc',
	grammar () {
		const keyword =
			/\b(?:asm|auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|in|inline|int|long|register|return|self|short|signed|sizeof|static|struct|super|switch|typedef|typeof|union|unsigned|void|volatile|while)\b|(?:@interface|@end|@implementation|@protocol|@class|@public|@protected|@private|@property|@try|@catch|@finally|@throw|@synthesize|@dynamic|@selector)\b/;

		// Type arguments can hold block types, so both kinds of brackets nest.
		// Numbers, and `^` without a parenthesis before it, are only in comparisons.
		let typeArguments = /(?!\b\d)[\w\s,:*]/.source;
		for (let i = 0; i < 3; i++) {
			typeArguments =
				/(?!\b\d)[\w\s,:*]|(?<=[\w\s])<(?:<self>)+>|\((?:\s*\^)?(?:<self>)*\)/.source.replace(
					/<self>/g,
					() => typeArguments
				);
		}
		const list = `<(?:${typeArguments})+>`;
		const listInside = {
			'keyword': keyword,
			'operator': /[*^]/,
			'punctuation': /[<>(),:]/,
		};

		return {
			'string': {
				pattern: /@?"(?:\\(?:\r\n|[\s\S])|[^"\\\r\n])*"/,
				greedy: true,
			},
			'keyword': keyword,
			'operator': /-[->]?|\+\+?|!=?|<<?=?|>>?=?|==?|&&?|\|\|?|[~^%?*\/@]/,
			$insertBefore: {
				'keyword': {
					// Type arguments, type parameters, and protocol lists
					'generics': [
						{
							// The header of an interface or protocol
							pattern: RegExp(/(@(?:interface|protocol)\s[\w\s:()]*)/.source + list),
							lookbehind: true,
							greedy: true,
							inside: listInside,
						},
						{
							// To not match comparisons, `<` has to come after
							//  1. `id` or a capitalized name, with no space on both sides of `<`, or
							//  2. another list, e.g. `NSArray<Foo *> <Bar>` or `@interface Foo<T> (Bar) <Baz>`.
							// After the list, only a block type (e.g. `id<Foo> (^)(int)`) can start with a parenthesis,
							// and `@` can only start a directive (e.g. `@property`), not a literal.
							pattern: RegExp(
								/(\b(?:id|_*[A-Z]\w*)(?:\s+(?=<\S))?|(?<=>)\s*(?:\(\w*\)\s*)?)/
									.source +
									list +
									/(?![\w+=>@!~-]|\s+\d|\s*(?:["']|@(?![a-z])|\((?!\s*\^)))/
										.source
							),
							lookbehind: true,
							greedy: true,
							inside: listInside,
						},
					],
				},
			},
			$delete: ['class-name'],
		};
	},
};
