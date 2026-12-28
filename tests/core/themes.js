import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { assert } from 'chai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const THEMES_DIR = path.join(__dirname, '../../src/themes');

/**
 * Strips CSS comments and extracts top-level `{ selector, declarations }` blocks.
 *
 * @param {string} css
 * @returns {Array<{ selector: string, declarations: string }>}
 */
function parseTopLevelRules (css) {
	const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
	const rules = [];
	let i = 0;

	while (i < stripped.length) {
		const open = stripped.indexOf('{', i);
		if (open === -1) break;

		const selector = stripped.slice(i, open).trim();
		let depth = 1;
		let j = open + 1;

		while (j < stripped.length && depth > 0) {
			if (stripped[j] === '{') depth++;
			else if (stripped[j] === '}') depth--;
			j++;
		}

		const declarations = stripped.slice(open + 1, j - 1).trim();
		if (selector.startsWith('@')) {
			rules.push(...parseTopLevelRules(declarations));
		}
		else {
			rules.push({ selector, declarations });
		}

		i = j;
	}

	return rules;
}

describe('Themes', () => {
	const themeFiles = readdirSync(THEMES_DIR)
		.filter(file => file.endsWith('.css'))
		.sort();

	it('- should have at least one theme file', () => {
		assert.isNotEmpty(themeFiles);
	});

	for (const file of themeFiles) {
		it(`- ${file} should only set font-size on pre[class*="language-"] > code`, () => {
			const css = readFileSync(path.join(THEMES_DIR, file), 'utf-8');
			const rules = parseTopLevelRules(css);

			const fontSizeRules = rules.filter(rule => /\bfont-size\s*:/i.test(rule.declarations));
			const hasPreCodeFontSize = fontSizeRules.some(rule => {
				const selectors = rule.selector.split(',').map(s => s.trim().replace(/\s+/g, ' '));
				return (
					selectors.includes('pre[class*="language-"] > code') &&
					/\bfont-size\s*:\s*1em\s*(?:;|$)/i.test(rule.declarations)
				);
			});

			assert.isTrue(
				hasPreCodeFontSize,
				`Expected ${file} to set font-size: 1em on pre[class*="language-"] > code`
			);

			for (const rule of fontSizeRules) {
				const selectors = rule.selector.split(',').map(s => s.trim().replace(/\s+/g, ' '));
				for (const selector of selectors) {
					assert.strictEqual(
						selector,
						'pre[class*="language-"] > code',
						`Expected ${file} not to override font-size on "${selector}"`
					);
				}
			}
		});
	}
});
