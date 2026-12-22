/* eslint-disable no-misleading-character-class */
/** @type {import('../types.d.ts').LanguageProto<'bsl'>} */
export default {
	id: 'bsl',
	alias: 'oscript',
	grammar () {
		// 1C:Enterprise
		// https://github.com/Diversus23/
		//

		// The characters a word is made of: \w and the Cyrillic letters. A keyword written in
		// Russian is one only as a whole word, which \b cannot tell, as it knows ASCII alone.
		const letter =
			'\\w\\u0400-\\u0484\\u0487-\\u052f\\u1d2b\\u1d78\\u2de0-\\u2dff\\ua640-\\ua69f\\ufe2e\\ufe2f';

		/**
		 * A pattern for the given words, matching any of them only as a whole word, in any case.
		 *
		 * @param {string} words
		 */
		const wholeWords = words => ({
			pattern: RegExp(`(^|[^${letter}])(?:${words})(?![${letter}])`, 'i'),
			lookbehind: true,
		});

		const keywordsRU =
			'пока|для|новый|прервать|попытка|исключение|вызватьисключение|иначе|конецпопытки|функция|перем|возврат|конецфункции|если|иначеесли|процедура|конецпроцедуры|тогда|знач|экспорт|конецесли|из|каждого|по|цикл|конеццикла|выполнить|продолжить|перейти|добавитьобработчик|удалитьобработчик|асинх|ждать';
		const keywordsEN =
			'addhandler|async|await|break|continue|do|each|else|elseif|elsif|enddo|endfunction|endif|endprocedure|endtry|except|execute|export|for|function|goto|if|in|new|procedure|raise|removehandler|return|then|to|try|val|var|while';

		// A name, which is no keyword
		const name = `(?!(?:${keywordsRU}|${keywordsEN})(?![${letter}]))(?!\\d)[${letter}]+`;

		return {
			'comment': /\/\/.*/,
			'string': [
				// Строки
				// Strings
				{
					pattern: /"(?:[^"]|"")*"(?!")/,
					greedy: true,
				},
				// Дата и время
				// Date & time
				{
					pattern: /'(?:[^'\r\n\\]|\\.)*'/,
				},
			],
			// The type a new object is made of. Новый and New stay outside the match, to be
			// highlighted as keywords.
			'class-name': {
				pattern: RegExp(`((?:^|[^${letter}])(?:новый|new)\\s+)${name}`, 'i'),
				lookbehind: true,
			},
			'boolean': [
				// RU
				wholeWords('истина|ложь'),
				// EN
				/\b(?:false|true)\b/i,
			],
			'constant': [
				// RU
				wholeWords('неопределено'),
				// EN
				/\b(?:null|undefined)\b/i,
			],
			'keyword': [
				// RU
				wholeWords(keywordsRU),
				{
					// EN
					pattern: RegExp(`\\b(?:${keywordsEN})\\b`, 'i'),
				},
			],
			// A procedure or function, where it is declared or called: a name before (
			'function': {
				pattern: RegExp(`(^|[^${letter}])${name}(?=\\s*\\()`, 'i'),
				lookbehind: true,
			},
			'number': {
				pattern: RegExp(
					`(^(?=\\d)|[^${letter}])(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:E[+-]?\\d+)?`,
					'i'
				),
				lookbehind: true,
			},
			'operator': [
				/[<>+\-*/]=?|[%=]/,
				// RU
				wholeWords('и|или|не'),
				// EN
				{
					pattern: /\b(?:and|not|or)\b/i,
				},
			],
			'punctuation': /\(\.|\.\)|[()\[\]:;,.]/,
			'directive': [
				// Теги препроцессора вида &Клиент, &Сервер, ...
				// Preprocessor tags of the type &Client, &Server, ...
				{
					pattern: /^([ \t]*)&.*/m,
					lookbehind: true,
					greedy: true,
					alias: 'important',
				},
				// Инструкции препроцессора вида:
				// #Если Сервер Тогда
				// ...
				// #КонецЕсли
				// Preprocessor instructions of the form:
				// #If Server Then
				// ...
				// #EndIf
				{
					pattern: /^([ \t]*)#.*/gm,
					lookbehind: true,
					greedy: true,
					alias: 'important',
				},
			],
		};
	},
};
