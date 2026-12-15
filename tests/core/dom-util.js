import { assert } from 'chai';
import { setLanguage } from '../../src/shared/dom-util.js';

describe('setLanguage', () => {
	it('removes the old language class without passing a RegExp object and flags to RegExp()', () => {
		// Internet Explorer 10/11 throw when `RegExp()` receives a RegExp object together with flags.
		const NativeRegExp = RegExp;
		globalThis.RegExp = /** @type {RegExpConstructor} */ (
			/** @type {unknown} */ (
				function (pattern, flags) {
					if (pattern instanceof NativeRegExp && flags !== undefined) {
						throw new TypeError('Invalid argument');
					}
					return new NativeRegExp(pattern, flags);
				}
			)
		);

		try {
			const element = {
				className: 'language-js line-numbers language-css',
				classList: {
					add (name) {
						element.className += ' ' + name;
					},
				},
			};

			setLanguage(/** @type {Element} */ (/** @type {unknown} */ (element)), 'markdown');

			assert.notInclude(element.className, 'language-js');
			assert.notInclude(element.className, 'language-css');
			assert.include(element.className, 'language-markdown');
			assert.include(element.className, 'line-numbers');
		}
		finally {
			globalThis.RegExp = NativeRegExp;
		}
	});
});
