/* eslint-disable no-misleading-character-class */

import registry from '../registry.js';

/** @type {import('../types.d.ts').LanguageProto<'bsl'>} */
const Self = {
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
		 * A pattern for the given words, matching any of them only as a whole word, in any case,
		 * and not after a dot, where a word is the name of a member, whatever word it is.
		 *
		 * @param {string} words
		 */
		const wholeWords = words => ({
			pattern: RegExp(`(^|[^.${letter}])(?:${words})(?![${letter}])`, 'i'),
			lookbehind: true,
		});

		const keywordsRU =
			'пока|для|новый|прервать|попытка|исключение|вызватьисключение|иначе|конецпопытки|функция|перем|возврат|конецфункции|если|иначеесли|процедура|конецпроцедуры|тогда|знач|экспорт|конецесли|из|каждого|по|цикл|конеццикла|выполнить|продолжить|перейти|добавитьобработчик|удалитьобработчик|асинх|ждать';
		const keywordsEN =
			'addhandler|async|await|break|continue|do|each|else|elseif|elsif|enddo|endfunction|endif|endprocedure|endtry|except|execute|export|for|function|goto|if|in|new|procedure|raise|removehandler|return|then|to|try|val|var|while';

		const operators = 'и|или|не|and|not|or';

		// A name, which is no keyword and no operator
		const name = `(?!(?:${keywordsRU}|${keywordsEN}|${operators})(?![${letter}]))(?!\\d)[${letter}]+`;

		// The global context, as the TextMate grammar of https://github.com/1c-syntax/1c-syntax
		// (MIT) lists it. Its procedures and functions, highlighted where they are called:
		const globalFunctions = [
			// Функции работы со значениями типа Строка
			'СтрДлина|StrLen|СокрЛ|TrimL|СокрП|TrimR|СокрЛП|TrimAll|Лев|Left|Прав|Right|Сред|Mid',
			'СтрНайти|StrFind|ВРег|Upper|НРег|Lower|ТРег|Title|Символ|Char|КодСимвола|CharCode',
			'ПустаяСтрока|IsBlankString|СтрЗаменить|StrReplace|СтрЧислоСтрок|StrLineCount',
			'СтрПолучитьСтроку|StrGetLine|СтрЧислоВхождений|StrOccurrenceCount|СтрСравнить',
			'StrCompare|СтрНачинаетсяС|StrStartsWith|СтрЗаканчиваетсяНа|StrEndsWith|СтрРазделить',
			'StrSplit|СтрСоединить|StrConcat',
			// Функции работы со значениями типа Число
			'Цел|Int|Окр|Round|ACos|ASin|ATan|Cos|Exp|Log|Log10|Pow|Sin|Sqrt|Tan',
			// Функции работы со значениями типа Дата
			'Год|Year|Месяц|Month|День|Day|Час|Hour|Минута|Minute|Секунда|Second|НачалоГода',
			'BegOfYear|НачалоДня|BegOfDay|НачалоКвартала|BegOfQuarter|НачалоМесяца|BegOfMonth',
			'НачалоМинуты|BegOfMinute|НачалоНедели|BegOfWeek|НачалоЧаса|BegOfHour|КонецГода',
			'EndOfYear|КонецДня|EndOfDay|КонецКвартала|EndOfQuarter|КонецМесяца|EndOfMonth',
			'КонецМинуты|EndOfMinute|КонецНедели|EndOfWeek|КонецЧаса|EndOfHour|НеделяГода',
			'WeekOfYear|ДеньГода|DayOfYear|ДеньНедели|WeekDay|ТекущаяДата|CurrentDate',
			'ДобавитьМесяц|AddMonth',
			// Функции работы со значениями типа Тип
			'Тип|Type|ТипЗнч|TypeOf',
			// Функции преобразования значений
			'Булево|Boolean|Число|Number|Строка|String|Дата|Date',
			// Процедуры и функции интерактивной работы
			'ПоказатьВопрос|ShowQueryBox|Вопрос|DoQueryBox|ПоказатьПредупреждение|ShowMessageBox',
			'Предупреждение|DoMessageBox|Сообщить|Message|ОчиститьСообщения|ClearMessages',
			'ОповеститьОбИзменении|NotifyChanged|Состояние|Status|Сигнал|Beep|ПоказатьЗначение',
			'ShowValue|ОткрытьЗначение|OpenValue|Оповестить|Notify|ОбработкаПрерыванияПользователя',
			'UserInterruptProcessing|ОткрытьСодержаниеСправки|OpenHelpContent|ОткрытьИндексСправки',
			'OpenHelpIndex|ОткрытьСправку|OpenHelp|ПоказатьИнформациюОбОшибке|ShowErrorInfo',
			'КраткоеПредставлениеОшибки|BriefErrorDescription|ПодробноеПредставлениеОшибки',
			'DetailErrorDescription|ПолучитьФорму|GetForm|ЗакрытьСправку|CloseHelp',
			'ПоказатьОповещениеПользователя|ShowUserNotification|ОткрытьФорму|OpenForm',
			'ОткрытьФормуМодально|OpenFormModal|АктивноеОкно|ActiveWindow',
			'ВыполнитьОбработкуОповещения|ExecuteNotifyProcessing',
			// Функции для вызова диалога ввода данных
			'ПоказатьВводЗначения|ShowInputValue|ВвестиЗначение|InputValue|ПоказатьВводЧисла',
			'ShowInputNumber|ВвестиЧисло|InputNumber|ПоказатьВводСтроки|ShowInputString',
			'ВвестиСтроку|InputString|ПоказатьВводДаты|ShowInputDate|ВвестиДату|InputDate',
			// Функции форматирования
			'Формат|Format|ЧислоПрописью|NumberInWords|НСтр|NStr|ПредставлениеПериода',
			'PeriodPresentation|СтрШаблон|StrTemplate',
			// Функции обращения к конфигурации
			'ПолучитьОбщийМакет|GetCommonTemplate|ПолучитьОбщуюФорму|GetCommonForm',
			'ПредопределенноеЗначение|PredefinedValue|ПолучитьПолноеИмяПредопределенногоЗначения',
			'GetPredefinedValueFullName',
			// Процедуры и функции сеанса работы
			'ПолучитьЗаголовокСистемы|GetCaption|ПолучитьСкоростьКлиентскогоСоединения',
			'GetClientConnectionSpeed|ПодключитьОбработчикОжидания|AttachIdleHandler',
			'УстановитьЗаголовокСистемы|SetCaption|ОтключитьОбработчикОжидания|DetachIdleHandler',
			'ИмяКомпьютера|ComputerName|ЗавершитьРаботуСистемы|Exit|ИмяПользователя|UserName',
			'ПрекратитьРаботуСистемы|Terminate|ПолноеИмяПользователя|UserFullName',
			'ЗаблокироватьРаботуПользователя|LockApplication|КаталогПрограммы|BinDir',
			'КаталогВременныхФайлов|TempFilesDir|ПравоДоступа|AccessRight|РольДоступна|IsInRole',
			'ТекущийЯзык|CurrentLanguage|ТекущийКодЛокализации|CurrentLocaleCode',
			'СтрокаСоединенияИнформационнойБазы|InfoBaseConnectionString',
			'ПодключитьОбработчикОповещения|AttachNotificationHandler',
			'ОтключитьОбработчикОповещения|DetachNotificationHandler|ПолучитьСообщенияПользователю',
			'GetUserMessages|ПараметрыДоступа|AccessParameters|ПредставлениеПриложения',
			'ApplicationPresentation|ТекущийЯзыкСистемы|CurrentSystemLanguage|ЗапуститьСистему',
			'RunSystem|ТекущийРежимЗапуска|CurrentRunMode|УстановитьЧасовойПоясСеанса',
			'SetSessionTimeZone|ЧасовойПоясСеанса|SessionTimeZone|ТекущаяДатаСеанса',
			'CurrentSessionDate|УстановитьКраткийЗаголовокПриложения|SetShortApplicationCaption',
			'ПолучитьКраткийЗаголовокПриложения|GetShortApplicationCaption|ПредставлениеПрава',
			'RightPresentation|ВыполнитьПроверкуПравДоступа|VerifyAccessRights',
			'РабочийКаталогДанныхПользователя|UserDataWorkDir|КаталогДокументов|DocumentsDir',
			'ПолучитьИнформациюЭкрановКлиента|GetClientDisplaysInformation',
			'ТекущийВариантОсновногоШрифтаКлиентскогоПриложения',
			'ClientApplicationBaseFontCurrentVariant|ТекущийВариантИнтерфейсаКлиентскогоПриложения',
			'ClientApplicationInterfaceCurrentVariant|УстановитьЗаголовокКлиентскогоПриложения',
			'SetClientApplicationCaption|ПолучитьЗаголовокКлиентскогоПриложения',
			'GetClientApplicationCaption|НачатьПолучениеКаталогаВременныхФайлов',
			'BeginGettingTempFilesDir|НачатьПолучениеКаталогаДокументов|BeginGettingDocumentsDir',
			'НачатьПолучениеРабочегоКаталогаДанныхПользователя|BeginGettingUserDataWorkDir',
			'ПодключитьОбработчикЗапросаНастроекКлиентаЛицензирования',
			'AttachLicensingClientParametersRequestHandler',
			'ОтключитьОбработчикЗапросаНастроекКлиентаЛицензирования',
			'DetachLicensingClientParametersRequestHandler|КаталогБиблиотекиМобильногоУстройства',
			'MobileDeviceLibraryDir',
			// Процедуры и функции сохранения значений
			'ЗначениеВСтрокуВнутр|ValueToStringInternal|ЗначениеИзСтрокиВнутр',
			'ValueFromStringInternal|ЗначениеВФайл|ValueToFile|ЗначениеИзФайла|ValueFromFile',
			// Процедуры и функции работы с операционной системой
			'КомандаСистемы|System|ЗапуститьПриложение|RunApp|ПолучитьCOMОбъект|GetCOMObject',
			'ПользователиОС|OSUsers|НачатьЗапускПриложения|BeginRunningApplication',
			// Процедуры и функции работы с внешними компонентами
			'ПодключитьВнешнююКомпоненту|AttachAddIn|НачатьУстановкуВнешнейКомпоненты',
			'BeginInstallAddIn|УстановитьВнешнююКомпоненту|InstallAddIn',
			'НачатьПодключениеВнешнейКомпоненты|BeginAttachingAddIn',
			// Процедуры и функции работы с файлами
			'КопироватьФайл|FileCopy|ПереместитьФайл|MoveFile|УдалитьФайлы|DeleteFiles|НайтиФайлы',
			'FindFiles|СоздатьКаталог|CreateDirectory|ПолучитьИмяВременногоФайла|GetTempFileName',
			'РазделитьФайл|SplitFile|ОбъединитьФайлы|MergeFiles|ПолучитьФайл|GetFile',
			'НачатьПомещениеФайла|BeginPutFile|ПоместитьФайл|PutFile|ЭтоАдресВременногоХранилища',
			'IsTempStorageURL|УдалитьИзВременногоХранилища|DeleteFromTempStorage',
			'ПолучитьИзВременногоХранилища|GetFromTempStorage|ПоместитьВоВременноеХранилище',
			'PutToTempStorage|ПодключитьРасширениеРаботыСФайлами|AttachFileSystemExtension',
			'НачатьУстановкуРасширенияРаботыСФайлами|BeginInstallFileSystemExtension',
			'УстановитьРасширениеРаботыСФайлами|InstallFileSystemExtension|ПолучитьФайлы|GetFiles',
			'ПоместитьФайлы|PutFiles|ЗапроситьРазрешениеПользователя|RequestUserPermission',
			'ПолучитьМаскуВсеФайлы|GetAllFilesMask|ПолучитьМаскуВсеФайлыКлиента',
			'GetClientAllFilesMask|ПолучитьМаскуВсеФайлыСервера|GetServerAllFilesMask',
			'ПолучитьРазделительПути|GetPathSeparator|ПолучитьРазделительПутиКлиента',
			'GetClientPathSeparator|ПолучитьРазделительПутиСервера|GetServerPathSeparator',
			'НачатьПодключениеРасширенияРаботыСФайлами|BeginAttachingFileSystemExtension',
			'НачатьЗапросРазрешенияПользователя|BeginRequestingUserPermission|НачатьПоискФайлов',
			'BeginFindingFiles|НачатьСозданиеКаталога|BeginCreatingDirectory',
			'НачатьКопированиеФайла|BeginCopyingFile|НачатьПеремещениеФайла|BeginMovingFile',
			'НачатьУдалениеФайлов|BeginDeletingFiles|НачатьПолучениеФайлов|BeginGettingFiles',
			'НачатьПомещениеФайлов|BeginPuttingFiles|НачатьСозданиеДвоичныхДанныхИзФайла',
			'BeginCreateBinaryDataFromFile',
			// Процедуры и функции работы с информационной базой
			'НачатьТранзакцию|BeginTransaction|ЗафиксироватьТранзакцию|CommitTransaction',
			'ОтменитьТранзакцию|RollbackTransaction|УстановитьМонопольныйРежим|SetExclusiveMode',
			'МонопольныйРежим|ExclusiveMode|ПолучитьОперативнуюОтметкуВремени|GetRealTimeTimestamp',
			'ПолучитьСоединенияИнформационнойБазы|GetInfoBaseConnections',
			'НомерСоединенияИнформационнойБазы|InfoBaseConnectionNumber|КонфигурацияИзменена',
			'ConfigurationChanged|КонфигурацияБазыДанныхИзмененаДинамически',
			'DataBaseConfigurationChangedDynamically|УстановитьВремяОжиданияБлокировкиДанных',
			'SetLockWaitTime|ОбновитьНумерациюОбъектов|RefreshObjectsNumbering',
			'ПолучитьВремяОжиданияБлокировкиДанных|GetLockWaitTime',
			'КодЛокализацииИнформационнойБазы|InfoBaseLocaleCode',
			'УстановитьМинимальнуюДлинуПаролейПользователей|SetUserPasswordMinLength',
			'ПолучитьМинимальнуюДлинуПаролейПользователей|GetUserPasswordMinLength',
			'ИнициализироватьПредопределенныеДанные|InitializePredefinedData',
			'УдалитьДанныеИнформационнойБазы|EraseInfoBaseData',
			'УстановитьПроверкуСложностиПаролейПользователей|SetUserPasswordStrengthCheck',
			'ПолучитьПроверкуСложностиПаролейПользователей|GetUserPasswordStrengthCheck',
			'ПолучитьСтруктуруХраненияБазыДанных|GetDBStorageStructureInfo',
			'УстановитьПривилегированныйРежим|SetPrivilegedMode|ПривилегированныйРежим',
			'PrivilegedMode|ТранзакцияАктивна|TransactionActive|НеобходимостьЗавершенияСоединения',
			'ConnectionStopRequest|НомерСеансаИнформационнойБазы|InfoBaseSessionNumber',
			'ПолучитьСеансыИнформационнойБазы|GetInfoBaseSessions',
			'ЗаблокироватьДанныеДляРедактирования|LockDataForEdit',
			'УстановитьСоединениеСВнешнимИсточникомДанных|ConnectExternalDataSource',
			'РазблокироватьДанныеДляРедактирования|UnlockDataForEdit',
			'РазорватьСоединениеСВнешнимИсточникомДанных|DisconnectExternalDataSource',
			'ПолучитьБлокировкуСеансов|GetSessionsLock|УстановитьБлокировкуСеансов|SetSessionsLock',
			'ОбновитьПовторноИспользуемыеЗначения|RefreshReusableValues|УстановитьБезопасныйРежим',
			'SetSafeMode|БезопасныйРежим|SafeMode|ПолучитьДанныеВыбора|GetChoiceData',
			'УстановитьЧасовойПоясИнформационнойБазы|SetInfoBaseTimeZone',
			'ПолучитьЧасовойПоясИнформационнойБазы|GetInfoBaseTimeZone',
			'ПолучитьОбновлениеКонфигурацииБазыДанных|GetDataBaseConfigurationUpdate',
			'УстановитьБезопасныйРежимРазделенияДанных|SetDataSeparationSafeMode',
			'БезопасныйРежимРазделенияДанных|DataSeparationSafeMode',
			'УстановитьВремяЗасыпанияПассивногоСеанса|SetPassiveSessionHibernateTime',
			'ПолучитьВремяЗасыпанияПассивногоСеанса|GetPassiveSessionHibernateTime',
			'УстановитьВремяЗавершенияСпящегоСеанса|SetHibernateSessionTerminateTime',
			'ПолучитьВремяЗавершенияСпящегоСеанса|GetHibernateSessionTerminateTime',
			'ПолучитьТекущийСеансИнформационнойБазы|GetCurrentInfoBaseSession',
			'ПолучитьИдентификаторКонфигурации|GetConfigurationID',
			'УстановитьНастройкиКлиентаЛицензирования|SetLicensingClientParameters',
			'ПолучитьИмяКлиентаЛицензирования|GetLicensingClientName',
			'ПолучитьДополнительныйПараметрКлиентаЛицензирования',
			'GetLicensingClientAdditionalParameter|ПолучитьОтключениеБезопасногоРежима',
			'GetSafeModeDisabled|УстановитьОтключениеБезопасногоРежима|SetSafeModeDisabled',
			// Процедуры и функции работы с данными информационной базы
			'НайтиПомеченныеНаУдаление|FindMarkedForDeletion|НайтиПоСсылкам|FindByRef',
			'УдалитьОбъекты|DeleteObjects',
			'УстановитьОбновлениеПредопределенныхДанныхИнформационнойБазы',
			'SetInfoBasePredefinedDataUpdate',
			'ПолучитьОбновлениеПредопределенныхДанныхИнформационнойБазы|GetInfoBasePredefinedData',
			// Процедуры и функции работы с XML
			'XMLСтрока|XMLString|XMLЗначение|XMLValue|XMLТип|XMLType|XMLТипЗнч|XMLTypeOf|ИзXMLТипа',
			'FromXMLType|ВозможностьЧтенияXML|CanReadXML|ПолучитьXMLТип|GetXMLType|ПрочитатьXML',
			'ReadXML|ЗаписатьXML|WriteXML|НайтиНедопустимыеСимволыXML|FindDisallowedXMLCharacters',
			'ИмпортМоделиXDTO|ImportXDTOModel|СоздатьФабрикуXDTO|CreateXDTOFactory',
			// Процедуры и функции работы с JSON
			'ЗаписатьJSON|WriteJSON|ПрочитатьJSON|ReadJSON|ПрочитатьДатуJSON|ReadJSONDate',
			'ЗаписатьДатуJSON|WriteJSONDate',
			// Процедуры и функции работы с журналом регистрации
			'ЗаписьЖурналаРегистрации|WriteLogEvent|ПолучитьИспользованиеЖурналаРегистрации',
			'GetEventLogUsing|УстановитьИспользованиеЖурналаРегистрации|SetEventLogUsing',
			'ПредставлениеСобытияЖурналаРегистрации|EventLogEventPresentation',
			'ВыгрузитьЖурналРегистрации|UnloadEventLog|ПолучитьЗначенияОтбораЖурналаРегистрации',
			'GetEventLogFilterValues|УстановитьИспользованиеСобытияЖурналаРегистрации',
			'SetEventLogEventUse|ПолучитьИспользованиеСобытияЖурналаРегистрации',
			'GetEventLogEventUse|СкопироватьЖурналРегистрации|CopyEventLog',
			'ОчиститьЖурналРегистрации|ClearEventLog',
			// Процедуры и функции работы с универсальными объектами
			'ЗначениеВДанныеФормы|ValueToFormData|ДанныеФормыВЗначение|FormDataToValue',
			'КопироватьДанныеФормы|CopyFormData|УстановитьСоответствиеОбъектаИФормы',
			'SetObjectAndFormConformity|ПолучитьСоответствиеОбъектаИФормы',
			'GetObjectAndFormConformity',
			// Процедуры и функции работы с функциональными опциями
			'ПолучитьФункциональнуюОпцию|GetFunctionalOption|ПолучитьФункциональнуюОпциюИнтерфейса',
			'GetInterfaceFunctionalOption|УстановитьПараметрыФункциональныхОпцийИнтерфейса',
			'SetInterfaceFunctionalOptionParameters|ПолучитьПараметрыФункциональныхОпцийИнтерфейса',
			'GetInterfaceFunctionalOptionParameters|ОбновитьИнтерфейс|RefreshInterface',
			// Процедуры и функции работы с криптографией
			'УстановитьРасширениеРаботыСКриптографией|InstallCryptoExtension',
			'НачатьУстановкуРасширенияРаботыСКриптографией|BeginInstallCryptoExtension',
			'ПодключитьРасширениеРаботыСКриптографией|AttachCryptoExtension',
			'НачатьПодключениеРасширенияРаботыСКриптографией|BeginAttachingCryptoExtension',
			// Процедуры и функции работы со стандартным интерфейсом OData
			'УстановитьСоставСтандартногоИнтерфейсаOData|SetStandardODataInterfaceContent',
			'ПолучитьСоставСтандартногоИнтерфейсаOData|GetStandardODataInterfaceContent',
			// Процедуры и функции работы с двоичными данными
			'СоединитьБуферыДвоичныхДанных|ConcatBinaryDataBuffers',
			// Прочие процедуры и функции
			'Мин|Min|Макс|Max|ОписаниеОшибки|ErrorDescription|Вычислить|Eval|ИнформацияОбОшибке',
			'ErrorInfo|Base64Значение|Base64Value|Base64Строка|Base64String',
			'ЗаполнитьЗначенияСвойств|FillPropertyValues|ЗначениеЗаполнено|ValueIsFilled',
			'ПолучитьПредставленияНавигационныхСсылок|GetURLsPresentations',
			'НайтиОкноПоНавигационнойСсылке|FindWindowByURL|ПолучитьОкна|GetWindows',
			'ПерейтиПоНавигационнойСсылке|GotoURL|ПолучитьНавигационнуюСсылку|GetURL',
			'ПолучитьДопустимыеКодыЛокализации|GetAvailableLocaleCodes',
			'ПолучитьНавигационнуюСсылкуИнформационнойБазы|GetInfoBaseURL',
			'ПредставлениеКодаЛокализации|LocaleCodePresentation|ПолучитьДопустимыеЧасовыеПояса',
			'GetAvailableTimeZones|ПредставлениеЧасовогоПояса|TimeZonePresentation',
			'ТекущаяУниверсальнаяДата|CurrentUniversalDate|ТекущаяУниверсальнаяДатаВМиллисекундах',
			'CurrentUniversalDateInMilliseconds|МестноеВремя|ToLocalTime|УниверсальноеВремя',
			'ToUniversalTime|ЧасовойПояс|TimeZone|СмещениеЛетнегоВремени|DaylightTimeOffset',
			'СмещениеСтандартногоВремени|StandardTimeOffset|КодироватьСтроку|EncodeString',
			'РаскодироватьСтроку|DecodeString|Найти|Find|ПродолжитьВызов|ProceedWithCall',
		].join('|');
		// Its properties that are objects, such as Справочники:
		const globalObjects = [
			// Свойства (классы)
			'WSСсылки|WSReferences|БиблиотекаКартинок|PictureLib',
			'БиблиотекаМакетовОформленияКомпоновкиДанных|DataCompositionAppearanceTemplateLib',
			'БиблиотекаСтилей|StyleLib|БизнесПроцессы|BusinessProcesses|ВнешниеИсточникиДанных',
			'ExternalDataSources|ВнешниеОбработки|ExternalDataProcessors|ВнешниеОтчеты',
			'ExternalReports|Документы|Documents|ДоставляемыеУведомления|DeliverableNotifications',
			'ЖурналыДокументов|DocumentJournals|Задачи|Tasks|ИнформацияОбИнтернетСоединении',
			'InternetConnectionInformation|ИспользованиеРабочейДаты|WorkingDateUse',
			'ИсторияРаботыПользователя|UserWorkHistory|Константы|Constants|КритерииОтбора',
			'FilterCriteria|Метаданные|Metadata|Обработки|DataProcessors',
			'ОтправкаДоставляемыхУведомлений|DeliverableNotificationSend|Отчеты|Reports',
			'ПараметрыСеанса|SessionParameters|Перечисления|Enums|ПланыВидовРасчета',
			'ChartsOfCalculationTypes|ПланыВидовХарактеристик|ChartsOfCharacteristicTypes',
			'ПланыОбмена|ExchangePlans|ПланыСчетов|ChartsOfAccounts|ПолнотекстовыйПоиск',
			'FullTextSearch|ПользователиИнформационнойБазы|InfoBaseUsers|Последовательности',
			'Sequences|РасширенияКонфигурации|ConfigurationExtensions|РегистрыБухгалтерии',
			'AccountingRegisters|РегистрыНакопления|AccumulationRegisters|РегистрыРасчета',
			'CalculationRegisters|РегистрыСведений|InformationRegisters|РегламентныеЗадания',
			'ScheduledJobs|СериализаторXDTO|XDTOSerializer|Справочники|Catalogs',
			'СредстваГеопозиционирования|LocationTools|СредстваКриптографии|CryptoToolsManager',
			'СредстваМультимедиа|MultimediaTools|СредстваОтображенияРекламы',
			'AdvertisingPresentationTools|СредстваПочты|MailTools|СредстваТелефонии|TelephonyTools',
			'ФабрикаXDTO|XDTOFactory|ФайловыеПотоки|FileStreams|ФоновыеЗадания|BackgroundJobs',
			'ХранилищаНастроек|SettingsStorages|ВстроенныеПокупки|InAppPurchases',
			'ОтображениеРекламы|AdRepresentation|ПанельЗадачОС|OSTaskbar|ПроверкаВстроенныхПокупок',
			'InAppPurchasesValidation',
		].join('|');
		// Its other properties:
		const globalProperties = [
			// Свойства (переменные)
			'ГлавныйИнтерфейс|MainInterface|ГлавныйСтиль|MainStyle|ПараметрЗапуска|LaunchParameter',
			'РабочаяДата|WorkingDate|ХранилищеВариантовОтчетов|ReportsVariantsStorage',
			'ХранилищеНастроекДанныхФорм|FormDataSettingsStorage|ХранилищеОбщихНастроек',
			'CommonSettingsStorage|ХранилищеПользовательскихНастроекДинамическихСписков',
			'DynamicListsUserSettingsStorage|ХранилищеПользовательскихНастроекОтчетов',
			'ReportsUserSettingsStorage|ХранилищеСистемныхНастроек|SystemSettingsStorage',
		].join('|');

		// The global context is not a member of another object: a name after . is not in it.
		const notMember = `(^|[^.${letter}])`;

		// A word called, before (, ahead. Checked before a long list of names, it spares the
		// engine from trying every name of the list on every word that is not called.
		const called = `(?=[${letter}]+\\s*\\()`;
		const calledInQuery = `(?=[${letter}]+[\\s|]*\\()`;

		// The query language, after 1c-syntax as well. Words of more than one, such as
		// УПОРЯДОЧИТЬ ПО, are one keyword, also where they are on lines of their own: what
		// is between them may hold the | a line of the string starts with.
		const gap = '[\\s|]+';
		const queryKeywords = [
			'выбрать|select|разрешенные|allowed|различные|distinct|первые|top|как|as',
			'пустаятаблица|emptytable|поместить|into|уничтожить|drop|из|from|где|where',
			`(?:левое|правое|полное)${gap}(?:внешнее${gap})?соединение|(?:внутреннее${gap})?соединение`,
			`(?:left|right|full)${gap}(?:outer${gap})?join|(?:inner${gap})?join`,
			`сгруппировать${gap}по(?:${gap}группирующим${gap}наборам)?`,
			`group${gap}by(?:${gap}grouping${gap}sets)?`,
			`имеющие|having|объединить(?:${gap}все)?|union(?:${gap}all)?`,
			`упорядочить${gap}по|order${gap}by`,
			`автоупорядочивание|autoorder|итоги|totals|по(?:${gap}общие)?|by(?:${gap}overall)?`,
			`(?:только${gap})?иерархия|(?:only${gap})?hierarchy|периодами|periods`,
			`индексировать(?:${gap}по(?:${gap}наборам)?)?|index(?:${gap}by(?:${gap}sets)?)?`,
			`выразить|cast|возр|asc|убыв|desc|для${gap}изменения|for${gap}update(?:${gap}of)?`,
			'спецсимвол|escape|сгруппированопо|groupedby',
			'выбор|case|когда|when|тогда|then|иначе|else|конец|end',
		].join('|');
		const queryOperators = [
			`не|not|и|and|или|or|в${gap}иерархии|in${gap}hierarchy|в|in|между|between`,
			`есть(?:${gap}не)?${gap}null|is(?:${gap}not)?${gap}null|подобно|like`,
		].join('|');
		const queryFunctions = [
			'значение|value|датавремя|datetime|тип|type',
			// Строки / Strings
			'подстрока|substring|нрег|lower|врег|upper|лев|left|прав|right|длинастроки|stringlength',
			'стрнайти|strfind|стрзаменить|strreplace|сокрлп|trimall|сокрл|triml|сокрп|trimr',
			// Даты / Dates
			'год|year|квартал|quarter|месяц|month|деньгода|dayofyear|день|day|неделя|week',
			'деньнедели|weekday|час|hour|минута|minute|секунда|second|началопериода|beginofperiod',
			'конецпериода|endofperiod|добавитькдате|dateadd|разностьдат|datediff|полугодие|halfyear',
			'декада|tendays',
			// Числа / Numbers
			'acos|cos|asin|sin|atan|tan|exp|pow|log10|log|цел|int|окр|round|sqrt',
			// Агрегатные / Aggregates
			'сумма|sum|среднее|avg|минимум|min|максимум|max|количество|count',
			// Прочие / Others
			'естьnull|isnull|представлениессылки|refpresentation|представление|presentation',
			'типзначения|valuetype|автономерзаписи|recordautonumber|размерхранимыхданных',
			'storeddatasize|уникальныйидентификатор|uuid',
		].join('|');

		const query = {
			// within the string, which spells a quote "" and goes on across lines after |.
			// Comments and strings are greedy both, so that whichever starts first wins: // in a
			// string is no comment, and "" in a comment is no string.
			'comment': {
				pattern: /\/\/(?:""|[^"\r\n])*/,
				greedy: true,
			},
			'string': {
				pattern: /""[^"]*""/,
				greedy: true,
			},
			'variable': RegExp(`&[${letter}]+`),
			// before the keywords, so that КАК is still there for ССЫЛКА to see
			'operator': [
				wholeWords(queryOperators),
				// ССЫЛКА, which is also the name of a field, as in Товары.Ссылка КАК Ссылка
				{
					pattern: RegExp(
						`(^|[^.${letter}])(?<!(?:как|as)${gap})(?:ссылка|refs)(?![${letter}])`,
						'i'
					),
					lookbehind: true,
				},
				/<>|<=|>=|[<>=+\-*/%]/,
			],
			'keyword': wholeWords(queryKeywords),
			'boolean': wholeWords('истина|ложь|true|false'),
			'constant': wholeWords('неопределено|undefined|null'),
			// The parenthesis after a function or a type may be on the next line of the string,
			// after the | it starts with.
			'builtin': {
				pattern: RegExp(
					// eslint-disable-next-line regexp/sort-alternatives -- queryFunctions kept in groups
					`${notMember}${calledInQuery}(?:${queryFunctions})(?=[\\s|]*\\()`,
					'i'
				),
				lookbehind: true,
			},
			// A type, which stands before or after a parenthesis, as in ВЫРАЗИТЬ(А КАК Число) or
			// ТИП(Строка). An alias may have the name of a type too, as in КАК Дата, and is none.
			'class-name': {
				pattern: RegExp(
					`${notMember}(?:число|number|строка|string|дата|date|булево|boolean)(?=[\\s|]*[()])`,
					'i'
				),
				lookbehind: true,
			},
			'number': {
				pattern: RegExp(`${notMember}\\d+(?:\\.\\d+)?(?![${letter}])`),
				lookbehind: true,
			},
			'punctuation': /[(),.;]/,
		};

		return {
			'comment': /\/\/.*/,
			'string': [
				// Строки
				// Strings
				{
					pattern: /"(?:[^"]|"")*"(?!")/,
					greedy: true,
					// A query is looked for only inside a string, from its start. As a token of
					// its own, greedy too, it went on looking for the next query through the
					// rest of the text each time a string took back what a comment had taken,
					// as it does for each // in a string.
					inside: {
						'query': {
							pattern: RegExp(
								`^"(?=[\\s|]*(?:выбрать|select)(?![${letter}]))[\\s\\S]+`,
								'i'
							),
							inside: query,
						},
					},
				},
				// Дата и время
				// Date & time
				{
					pattern: /'(?:[^'\r\n\\]|\\.)*'/,
				},
			],
			// A variable, as 1c-syntax finds one. Right after the strings, while no other token
			// has cut a line into pieces, so that ^ is still the start of a line.
			'variable': [
				// The name a statement assigns to: at the start of a line or after ;, before =
				{
					pattern: RegExp(`((?:^|;)[ \\t]*)${name}(?=[ \\t]*=)`, 'im'),
					lookbehind: true,
				},
				// The name after Перем and Var
				{
					pattern: RegExp(`((?:^|[^${letter}])(?:перем|var)\\s+)${name}`, 'i'),
					lookbehind: true,
				},
			],
			// The type a new object is made of. Новый and New stay outside the match, to be
			// highlighted as keywords.
			'class-name': [
				{
					pattern: RegExp(`((?:^|[^${letter}])(?:новый|new)\\s+)${name}`, 'i'),
					lookbehind: true,
				},
				// The objects of the global context, such as Справочники
				{
					pattern: RegExp(`${notMember}(?:${globalObjects})(?![${letter}])`, 'i'),
					lookbehind: true,
				},
			],
			// The words below, in Russian and in English alike, are whole words: \b would take
			// Null in ЕстьNull for one, as it sees no word in the Cyrillic letters before it.
			'boolean': wholeWords('истина|ложь|false|true'),
			'constant': wholeWords('неопределено|null|undefined'),
			'keyword': wholeWords(`${keywordsRU}|${keywordsEN}`),
			'builtin': [
				// The procedures and functions of the global context, where they are called
				{
					// eslint-disable-next-line regexp/sort-alternatives -- globalFunctions kept in the groups of 1c-syntax
					pattern: RegExp(`${notMember}${called}(?:${globalFunctions})(?=\\s*\\()`, 'i'),
					lookbehind: true,
				},
				// The other properties of the global context
				{
					pattern: RegExp(`${notMember}(?:${globalProperties})(?![${letter}])`, 'i'),
					lookbehind: true,
				},
			],
			// A procedure or function, where it is declared or called: a name before (
			'function': [
				// A method, after a dot, which may have the name of a keyword, as Выполнить
				{
					pattern: RegExp(`(\\.\\s*)(?!\\d)[${letter}]+(?=\\s*\\()`),
					lookbehind: true,
				},
				{
					pattern: RegExp(`(^|[^${letter}])${called}${name}(?=\\s*\\()`, 'i'),
					lookbehind: true,
				},
			],
			'number': {
				pattern: RegExp(
					`(^(?=\\d)|[^${letter}])(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:E[+-]?\\d+)?`,
					'i'
				),
				lookbehind: true,
			},
			'operator': [/[<>+\-*/]=?|[%=]/, wholeWords(operators)],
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

export default Self;

registry.add(Self);
