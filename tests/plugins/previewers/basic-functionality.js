import { assert } from 'chai';
import { createTestSuite } from '../../helper/prism-dom-util.js';

describe('Previewers', () => {
	const { it } = createTestSuite({
		languages: ['css', 'sass', 'stylus', 'markup'],
		plugins: 'previewers',
	});

	it('should add previewer tokens in CSS', ({ util }) => {
		util.assert.highlightElement({
			language: 'css',
			code: `a {
	background: linear-gradient(90deg, red, blue);
	transform: rotate(45deg);
	transition: color 0.5s ease-in-out;
}`,
		});
	});

	it('should add previewer tokens in Sass', ({ util }) => {
		util.assert.highlightElement({
			language: 'sass',
			code: `$angle: 30deg
a
  transition: 2s ease-in`,
		});
	});

	it('should add previewer tokens in Stylus', ({ util }) => {
		util.assert.highlightElement({
			language: 'stylus',
			code: `a
  transform rotate(45deg)
  transition 2s ease`,
		});
	});

	it('should keep a gradient with nested functions in one token', ({ util }) => {
		util.assert.highlightElement({
			language: 'css',
			code: `a {
	background: linear-gradient(calc(90deg + 10deg), red, blue);
}`,
		});
	});

	it('should add previewer tokens in markup attributes', ({ util }) => {
		util.assert.highlightElement({
			language: 'markup',
			code: `<div data-angle="45deg" data-time="2s"></div>`,
		});
	});

	it('should add previewer tokens in markup after an html block', ({ util }) => {
		util.assert.highlight({ language: 'html', code: 'a' });
		util.assert.highlightElement({
			language: 'markup',
			code: `<div data-angle="45deg"></div>`,
		});
	});

	it('should not stack mouseover listeners when re-highlighting the same element', ({
		Prism,
		document,
	}) => {
		const previewers = Prism.pluginRegistry.peek('previewers').plugin;
		const color = previewers.byType.get('color');
		let calls = 0;
		const original = color.tryShow;
		color.tryShow = () => {
			calls++;
		};

		try {
			const code = document.createElement('code');
			code.className = 'language-css';
			code.textContent = 'a { color: red; }';
			document.body.appendChild(code);

			Prism.highlightElement(code);
			Prism.highlightElement(code);
			Prism.highlightElement(code);

			const target = code.querySelector('.token') ?? code;
			target.dispatchEvent(
				new document.defaultView.MouseEvent('mouseover', { bubbles: true })
			);
			assert.strictEqual(calls, 1);

			calls = 0;
			code.className = 'language-markup';
			code.textContent = '<div data-angle="45deg"></div>';
			Prism.highlightElement(code);
			code.dispatchEvent(new document.defaultView.MouseEvent('mouseover', { bubbles: true }));
			assert.strictEqual(calls, 1);
		}
		finally {
			color.tryShow = original;
		}
	});

	it('should remove an existing mouseover listener when a language has no previewers', async ({
		document,
	}) => {
		const { Previewer, PreviewerCollection } = await import(
			'../../../src/plugins/previewers/previewers.js'
		);
		const collection = new PreviewerCollection();
		let calls = 0;
		const spy = new Previewer('spy', () => false, ['css']);
		spy.tryShow = () => {
			calls++;
		};
		collection.add(spy);

		const code = document.createElement('code');
		collection.initEvents(code, 'css');
		collection.initEvents(code, 'css');
		code.dispatchEvent(new document.defaultView.MouseEvent('mouseover', { bubbles: true }));
		assert.strictEqual(calls, 1);

		calls = 0;
		collection.initEvents(code, 'javascript');
		code.dispatchEvent(new document.defaultView.MouseEvent('mouseover', { bubbles: true }));
		assert.strictEqual(calls, 0);
	});
});

describe('Previewers without CSS', () => {
	const { it } = createTestSuite({
		languages: ['stylus'],
		plugins: 'previewers',
	});

	it('should add previewer tokens in Stylus', ({ util }) => {
		util.assert.highlightElement({
			language: 'stylus',
			code: `a
  color #fff
  transition 1s`,
		});
	});
});
