import { camelToKebabCase } from '../../shared/util.js';
import singleton from '../prism.js';

/**
 * Inline grammars inherit the enclosing language. A language id starts a new
 * scope, even if it is embedded several levels below the outer language.
 *
 * @this {Prism}
 * @param {GrammarRef} reference
 * @param {Grammar} self
 * @returns {{ grammar: Grammar, self: Grammar } | undefined}
 */
export function resolve (reference, self) {
	const prism = this ?? singleton;

	if (typeof reference === 'function') {
		reference = reference.call(prism);
	}
	if (reference === '$self') {
		return { grammar: self, self };
	}
	if (typeof reference === 'string') {
		reference = prism.languageRegistry.getLanguage(reference)?.resolvedGrammar;
	}
	if (!reference) {
		return;
	}

	// A language can also be embedded by its grammar object (e.g. languages.javascript).
	if (prism.languageRegistry.grammars.has(reference)) {
		self = reference;
	}

	if (reference.$rest) {
		const rest = resolve.call(prism, reference.$rest, self);
		const grammar = { ...reference, ...rest?.grammar };
		delete grammar.$rest;
		return { grammar, self: rest?.self ?? self };
	}

	return { grammar: reference, self };
}

/**
 *
 * @param {RegExpExecArray} match
 * @returns {({type: string, content: string} | string)[]}
 */
export function tokenizeByNamedGroups (match) {
	const str = match[0];
	const result = [];
	let i = 0;

	const entries = Object.entries(match.indices?.groups || {})
		// A group that did not take part in the match has no indices
		.filter(([, indices]) => indices)
		.map(([type, [start, end]]) => ({
			type,
			start: start - match.index,
			end: end - match.index,
		}))
		.sort((a, b) => a.start - b.start);

	for (let { type, start, end } of entries) {
		// Skip empty groups, groups nested in an emitted one,
		// and groups in a lookaround outside the match
		if (start === end || start < i || end > str.length) {
			continue;
		}

		if (start > i) {
			result.push(str.slice(i, start));
		}

		const content = str.slice(start, end);
		type = camelToKebabCase(type);
		result.push({ type, content });
		i = end;
	}

	if (i < str.length) {
		result.push(str.slice(i));
	}

	return result;
}

/**
 * @import { Prism } from '../prism.js';
 * @import { Grammar, GrammarRef } from '../../types.d.ts';
 */
