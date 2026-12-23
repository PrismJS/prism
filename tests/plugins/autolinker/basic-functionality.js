const { assert } = require('chai');
const { createScopedPrismDom } = require('../../helper/prism-dom-util');


describe('Autolinker', function () {
	const { Prism, document } = createScopedPrismDom(this, {
		languages: 'javascript',
		plugins: 'autolinker'
	});

	function highlight(code) {
		const element = document.createElement('CODE');
		element.classList.add('language-javascript');
		element.textContent = code;
		Prism.highlightElement(element);
		return element;
	}

	function assertLink(code, { text, href }) {
		const element = highlight(code);
		const links = element.querySelectorAll('a');
		assert.strictEqual(links.length, 1, code);
		assert.strictEqual(links[0].textContent, text);
		assert.strictEqual(links[0].getAttribute('href'), href);
		assert.strictEqual(links[0].children.length, 0, 'The link text must not contain elements');
	}

	function assertNoLink(code) {
		const element = highlight(code);
		assert.isNull(element.querySelector('a'), code);
		assert.strictEqual(element.textContent, code);
	}


	it('should link URLs and emails', function () {
		assertLink('// https://example.com/a?b=c#d', {
			text: 'https://example.com/a?b=c#d',
			href: 'https://example.com/a?b=c#d'
		});
		assertLink('// foo@example.com', {
			text: 'foo@example.com',
			href: 'mailto:foo@example.com'
		});
	});

	it('should link Markdown links', function () {
		for (const href of [
			'https://example.com',
			'HTTPS://example.com',
			'mailto:foo@example.com',
			'tel:123',
			'//example.com/a',
			'/guide/intro',
			'./a.html#x',
			'a.html?b=c:d',
			'#a:b'
		]) {
			assertLink(`// [Text](${href})`, { text: 'Text', href });
		}
	});

	it('should decode non-ASCII characters in the link text', function () {
		assertLink('// https://ru.wikipedia.org/wiki/%D0%9A%D0%BE%D1%82', {
			text: 'https://ru.wikipedia.org/wiki/Кот',
			href: 'https://ru.wikipedia.org/wiki/%D0%9A%D0%BE%D1%82'
		});
	});

	it('should keep invalid escapes in the link text', function () {
		for (const url of ['https://example.com/100%', 'https://example.com/%FF', 'https://example.com/%C0%BC']) {
			assertLink('// ' + url, { text: url, href: url });
		}
	});

	it('should not decode markup in the link text', function () {
		assertLink('// [%3Cb%3EText%3C/b%3E](https://example.com)', {
			text: '%3Cb%3EText%3C/b%3E',
			href: 'https://example.com'
		});
		assertLink('// https://example.com/%3Cb%3E', {
			text: 'https://example.com/%3Cb%3E',
			href: 'https://example.com/%3Cb%3E'
		});
		assertLink('// foo%3Cb%3E@example.com', {
			text: 'foo%3Cb%3E@example.com',
			href: 'mailto:foo%3Cb%3E@example.com'
		});
	});

	it('should not link Markdown links that can run scripts', function () {
		for (const href of [
			'javascript:foo',
			'JavaScript:foo',
			'javascript://example.com/%0Afoo',
			' javascript:foo',
			'\x01javascript:foo',
			'java\tscript:foo',
			'java\nscript:foo',
			'javascript\n:foo',
			'vbscript:foo',
			'data:text/html,foo'
		]) {
			assertNoLink(`/* [Text](${href}) */`);
		}
	});
});
