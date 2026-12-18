import prism from '../../global.js';
import { isActive } from '../../shared/dom-util.js';
import { lazy, noop } from '../../shared/util.js';
import { combineCallbacks } from '../../util/combine-callbacks.js';

const LINE_NUMBERS_CLASS = 'line-numbers';
const LINKABLE_LINE_NUMBERS_CLASS = 'linkable-line-numbers';
const NEW_LINE_EXP = /\n(?!$)/g;

/**
 *
 * @param {string} selector
 * @param {ParentNode} [container=document]
 * @returns {Element[]}
 */
function $$ (selector, container = document) {
	return [...container.querySelectorAll(selector)];
}

/**
 * Returns the top offset of the content box of the given parent and the content box of one of its children.
 *
 * @param {HTMLElement} parent
 * @param {HTMLElement} child
 * @returns {number}
 */
function getContentBoxTopOffset (parent, child) {
	const parentStyle = getComputedStyle(parent);
	const childStyle = getComputedStyle(child);

	/**
	 * Returns the numeric value of the given pixel value.
	 *
	 * @param {string} px
	 * @returns {number}
	 */
	function pxToNumber (px) {
		return +px.substr(0, px.length - 2);
	}

	return (
		child.offsetTop +
		pxToNumber(childStyle.borderTopWidth) +
		pxToNumber(childStyle.paddingTop) -
		pxToNumber(parentStyle.paddingTop)
	);
}

/**
 * Returns a function that counts the rows that the given number of first lines of the given `<code>` take.
 * A line that wraps takes several rows.
 *
 * @param {HTMLElement} code
 * @param {number} rowHeight The height of a row in client rects.
 * @returns {(lines: number) => number}
 */
function measureRows (code, rowHeight) {
	// Earlier highlights are children of `<code>`, and their text is not code
	const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT, node =>
		/** @type {Text} */ (node).length && !node.parentElement?.matches('.line-highlight')
			? NodeFilter.FILTER_ACCEPT
			: NodeFilter.FILTER_REJECT);
	const range = document.createRange();
	/**
	 * Returns the top of the row with the given character, or `undefined` when the character is not rendered.
	 *
	 * @param {Text} node
	 * @param {number} index
	 */
	const getTop = (node, index) => {
		range.setStart(node, index);
		range.setEnd(node, index + 1);
		return range.getClientRects()[0]?.top;
	};

	let node = /** @type {Text | null} */ (walker.nextNode());
	const origin = node && getTop(node, 0);
	if (!node || origin == null) {
		return lines => lines;
	}

	/**
	 * The last character of each line: its line break, or the last character of the code.
	 *
	 * @type {[Text, number][]}
	 */
	const ends = [];
	let last = node;
	for (; node; node = /** @type {Text | null} */ (walker.nextNode())) {
		for (const { index } of node.data.matchAll(/\n/g)) {
			ends.push([node, index]);
		}
		last = node;
	}
	ends.push([last, last.length - 1]);

	return function rows (lines) {
		const end = ends[Math.min(lines, ends.length) - 1];
		if (!end) {
			// Lines before the first one, e.g. below `data-line-offset`, stay above the code
			return lines;
		}

		const top = getTop(...end);
		// A line that is not rendered takes no rows
		return top === undefined ? rows(lines - 1) : Math.round((top - origin) / rowHeight) + 1;
	};
}

/**
 * Returns whether the given element has the given class.
 *
 * @param {Element} element
 * @param {string} className
 * @returns {boolean}
 */
function hasClass (element, className) {
	return element.classList.contains(className);
}

/**
 * Calls the given function.
 *
 * @param {() => void} func
 * @returns {void}
 */
function callFunction (func) {
	func();
}

// Some browsers round the line-height, others don't.
// We need to test for it to position the elements properly.
const isLineHeightRounded = lazy(() => {
	const d = document.createElement('div');
	d.style.fontSize = '13px';
	d.style.lineHeight = '1.5';
	d.style.padding = '0';
	d.style.border = '0';
	d.innerHTML = '&nbsp;<br />&nbsp;';
	document.body.appendChild(d);
	// Browsers that round the line-height should have offsetHeight === 38
	// The others should have 39.
	const result = d.offsetHeight === 38;
	document.body.removeChild(d);
	return result;
});

export class LineHighlight {
	/**
	 * @package
	 */
	scrollIntoView = true;
	/** @type {Prism} */
	Prism;

	/**
	 * @param {Prism} Prism
	 */
	constructor (Prism) {
		this.Prism = Prism;
	}
	/**
	 * Highlights the lines of the given pre.
	 *
	 * This function is split into a DOM measuring and mutate phase to improve performance.
	 * The returned function mutates the DOM when called.
	 *
	 * @param {HTMLElement} pre
	 * @param {string | null} [lines]
	 * @param {string} [classes='']
	 */
	highlightLines (pre, lines, classes = '') {
		lines = typeof lines === 'string' ? lines : pre.getAttribute('data-line') || '';

		const ranges = lines.replace(/\s+/g, '').split(',').filter(Boolean);

		const parseMethod = isLineHeightRounded() ? parseInt : parseFloat;
		const lineHeight = parseMethod(getComputedStyle(pre).lineHeight);
		const hasLineNumbers = isActive(pre, LINE_NUMBERS_CLASS);
		/** @type {LineNumbers | undefined} */
		const lineNumbers = hasLineNumbers
			? this.Prism.pluginRegistry.peek('line-numbers')?.plugin
			: undefined;
		// Line Numbers counts lines from `data-start`, and `data-line` follows the numbers it shows
		const offset = lineNumbers
			? parseInt(pre.getAttribute('data-start') || '1', 10) - 1
			: Number(pre.getAttribute('data-line-offset')) || 0;
		const codeElement = pre.querySelector('code');
		const parentElement = hasLineNumbers ? pre : codeElement || pre;
		/** @type {(function():void)[]} */
		const mutateActions = [];
		const lineBreakMatch = codeElement?.textContent?.match(NEW_LINE_EXP);
		const numberOfLines = lineBreakMatch ? lineBreakMatch.length + 1 : 1;
		/**
		 * The top offset between the content box of the <code> element and the content box of the parent element of
		 * the line highlight element (either `<pre>` or `<code>`).
		 *
		 * This offset might not be zero for some themes where the <code> element has a top margin. Some plugins
		 * (or users) might also add element above the <code> element. Because the line highlight is aligned relative
		 * to the <pre> element, we have to take this into account.
		 *
		 * This offset will be 0 if the parent element of the line highlight element is the `<code>` element.
		 */
		const codePreOffset =
			!codeElement || parentElement === codeElement
				? 0
				: getContentBoxTopOffset(pre, codeElement);

		// Lines that wrap take several rows, so the rows have to be measured.
		// Client rects follow the transforms of the ancestors, e.g. a scaled slide, and `line-height` does not.
		const rows =
			!lineNumbers && codeElement && getComputedStyle(codeElement).textWrapMode === 'wrap'
				? measureRows(
						codeElement,
						(lineHeight * pre.getBoundingClientRect().height) / pre.offsetHeight
					)
				: (/** @type {number} */ lines) => lines;

		ranges.forEach(currentRange => {
			const range = currentRange.split('-');

			const start = +range[0];
			let end = +range[1] || start;
			end = Math.min(numberOfLines + offset, end);

			if (end < start) {
				return;
			}

			/** @type {HTMLElement} */
			const line =
				pre.querySelector('.line-highlight[data-range="' + currentRange + '"]') ||
				document.createElement('div');

			mutateActions.push(() => {
				line.setAttribute('aria-hidden', 'true');
				line.setAttribute('data-range', currentRange);
				line.className = classes + ' line-highlight';
			});

			// if the line-numbers plugin is enabled, then there is no reason for this plugin to display the line numbers
			if (lineNumbers) {
				const startNode = lineNumbers.getLine(pre, start);
				const endNode = lineNumbers.getLine(pre, end);

				if (startNode) {
					const top = `${startNode.offsetTop + codePreOffset}px`;
					mutateActions.push(() => {
						line.style.top = top;
					});
				}

				if (startNode && endNode) {
					const height = `${endNode.offsetTop - startNode.offsetTop + endNode.offsetHeight}px`;
					mutateActions.push(() => {
						line.style.height = height;
					});
				}
			}
			else {
				const top = rows(start - offset - 1);
				const bottom = rows(end - offset);

				mutateActions.push(() => {
					line.setAttribute('data-start', String(start));

					if (end > start) {
						line.setAttribute('data-end', String(end));
					}

					line.style.top = `${top * lineHeight + codePreOffset}px`;

					line.textContent = ' \n'.repeat(bottom - top);
				});
			}

			mutateActions.push(() => {
				line.style.width = `${pre.scrollWidth}px`;
			});

			mutateActions.push(() => {
				// allow this to play nicely with the line-numbers plugin
				// need to attack to pre as when line-numbers is enabled, the code tag is relatively which screws up the positioning
				parentElement.appendChild(line);
			});
		});

		const id = pre.id;
		if (lineNumbers && isActive(pre, LINKABLE_LINE_NUMBERS_CLASS) && id) {
			// This implements linkable line numbers. Linkable line numbers use Line Highlight to create a link to a
			// specific line. For this to work, the pre element has to:
			//  1) have line numbers,
			//  2) have the `linkable-line-numbers` class or an ascendant that has that class, and
			//  3) have an id.

			if (!hasClass(pre, LINKABLE_LINE_NUMBERS_CLASS)) {
				// add class to pre
				mutateActions.push(() => {
					pre.classList.add(LINKABLE_LINE_NUMBERS_CLASS);
				});
			}

			const start = parseInt(pre.getAttribute('data-start') || '1');

			// iterate all line number spans
			lineNumbers.getLines(pre)?.forEach((lineSpan, i) => {
				const lineNumber = i + start;
				lineSpan.onclick = () => {
					const hash = `${id}.${lineNumber}`;

					// this will prevent scrolling since the span is obviously in view
					this.scrollIntoView = false;
					location.hash = hash;
					setTimeout(() => {
						this.scrollIntoView = true;
					}, 1);
				};
			});
		}

		return function () {
			mutateActions.forEach(callFunction);
		};
	}
}

/** @type {import('../../types.d.ts').PluginProto<'line-highlight'>} */
const Self = {
	id: 'line-highlight',
	optional: 'line-numbers',
	plugin (Prism) {
		return new LineHighlight(Prism);
	},
	effect (Prism) {
		if (typeof document === 'undefined') {
			return noop;
		}

		/**
		 * Returns whether the Line Highlight plugin is active for the given element.
		 *
		 * If this function returns `false`, do not call `highlightLines` for the given element.
		 *
		 * @param {Element | null | undefined} pre
		 * @returns {pre is HTMLPreElement}
		 */
		function isActiveFor (pre) {
			if (!pre || !/pre/i.test(pre.nodeName)) {
				return false;
			}

			if (pre.hasAttribute('data-line')) {
				return true;
			}

			if (pre.id && isActive(pre, LINKABLE_LINE_NUMBERS_CLASS)) {
				// Technically, the line numbers plugin is also necessary but this plugin doesn't control the classes of
				// the line numbers plugin, so we can't assume that they are present.
				return true;
			}

			return false;
		}

		const applyHash = () => {
			const hash = location.hash.slice(1);

			// Remove pre-existing temporary lines
			$$('.temporary.line-highlight').forEach(line => {
				line.remove();
			});

			const range = (hash.match(/\.([\d,-]+)$/) || [, ''])[1];

			if (!range || document.getElementById(hash)) {
				return;
			}

			const id = hash.slice(0, hash.lastIndexOf('.'));
			const pre = document.getElementById(id);

			if (!pre) {
				return;
			}

			if (!pre.hasAttribute('data-line')) {
				pre.setAttribute('data-line', '');
			}

			/** @type {LineHighlight} */
			const lineHighlight = Prism.pluginRegistry.peek(Self)?.plugin;
			const mutateDom = lineHighlight.highlightLines(pre, range, 'temporary ');
			mutateDom();

			if (lineHighlight.scrollIntoView) {
				document.querySelector('.temporary.line-highlight')?.scrollIntoView();
			}
		};
		const onResize = () => {
			$$('pre')
				.filter(isActiveFor)
				.map(pre => {
					/** @type {LineHighlight} */
					const lineHighlight = Prism.pluginRegistry.peek(Self)?.plugin;
					return lineHighlight.highlightLines(pre);
				})
				.forEach(callFunction);
		};

		window.addEventListener('hashchange', applyHash);
		window.addEventListener('resize', onResize);

		const removeEventListeners = () => {
			window.removeEventListener('hashchange', applyHash);
			window.removeEventListener('resize', onResize);
		};

		/** @type {number | NodeJS.Timeout | undefined} */
		let fakeTimer = undefined; // Hack to limit the number of times applyHash() runs

		const beforeSanityHook = Prism.hooks.add('before-sanity-check', env => {
			const pre = env.element.parentElement;
			if (!isActiveFor(pre)) {
				return;
			}

			/*
			 * Cleanup for other plugins (e.g. autoloader).
			 *
			 * Sometimes <code> blocks are highlighted multiple times. It is necessary
			 * to cleanup any left-over tags, because the whitespace inside of the <div>
			 * tags change the content of the <code> tag.
			 */
			let num = 0;
			$$('.line-highlight', pre).forEach(line => {
				num += (line.textContent || '').length;
				line.remove();
			});
			// Remove extra whitespace
			if (num && /^(?: \n)+$/.test(env.code.slice(-num))) {
				env.code = env.code.slice(0, -num);
			}
		});

		const completeHook = Prism.hooks.add('complete', env => {
			const pre = env.element.parentElement;
			if (!isActiveFor(pre)) {
				return;
			}

			if (fakeTimer !== undefined) {
				clearTimeout(fakeTimer);
			}

			/** @type {LineHighlight} */
			const lineHighlight = Prism.pluginRegistry.peek(Self)?.plugin;
			const mutateDom = lineHighlight.highlightLines(pre);
			mutateDom();
			fakeTimer = setTimeout(applyHash, 1);
		});

		return combineCallbacks(removeEventListeners, beforeSanityHook, completeHook);
	},
};

export default Self;

prism.pluginRegistry.add(Self);

/**
 * @typedef {import('../../core.js').Prism} Prism
 * @typedef {import('../line-numbers/line-numbers.js').LineNumbers} LineNumbers
 */
