export const LANGS = ['en', 'ru'] as const
export type Lang = (typeof LANGS)[number]
export const DEFAULT_LANG: Lang = 'en'
export const LANG_NAMES: Record<Lang, string> = { en: 'English', ru: 'Русский' }

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value)
}

const en = {
  // общее
  'common.failed': 'Something went wrong',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.add': 'Add',
  'common.title': 'Title',
  'common.untitled': 'Untitled',
  'boot.noApi': 'Start AiTrack with npm start',

  // стартовый экран
  'welcome.projects': 'Projects',
  'welcome.noteBefore': 'A project is a folder. Tasks live in its',
  'welcome.noteAfter': ' folder and are read by both people and AI.',
  'welcome.keyOpen': 'open folder',
  'welcome.keySearch': 'search',
  'welcome.language': 'Language',
  'theme.toLight': 'Switch to light theme',
  'theme.toDark': 'Switch to dark theme',
  'welcome.heroTitle': 'Welcome to AiTrack',
  'welcome.heroText1': 'Open a project folder and a task board will appear in it.',
  'welcome.heroText2': 'AI reads the tasks and adds its questions right into the cards.',
  'welcome.heroTile': 'Open or create a folder',
  'welcome.search': 'Search projects',
  'welcome.openFolder': 'Open folder',
  'welcome.nothingFound': 'Nothing found for “{q}”',
  'welcome.actions': 'Actions',
  'welcome.open': 'Open',
  'welcome.forget': 'Remove from list',
  'welcome.openFailed': 'Could not open the folder',
  'ago.now': 'just now',
  'ago.min': '{n} min ago',
  'ago.hour': '{n} h ago',
  'ago.yesterday': 'yesterday',
  'ago.day': '{n} d ago',

  // доска
  'board.toProjects': 'Back to projects',
  'board.statuses': 'Statuses',
  'board.reveal': 'Open .aitrack',
  'board.openOther': 'Open another folder',
  'board.closeProject': 'Close project',
  'board.recent': 'Recent',
  'board.fileKept': '{error}. The file was not overwritten.',
  'board.dragColumn': 'Drag to reorder columns',
  'board.renameColumn': 'Rename column',
  'board.copyStatusForAi': 'Copy status for an AI agent: AGENTS.md path and task files',
  'board.openTask': 'Open task',
  'board.addTask': '+ Add task',
  'board.taskTitle': 'Task title',
  'board.questions': '{a}/{n} questions',

  // окно задачи
  'task.dialog': 'Task {id}',
  'task.copyForAi': 'Copy for AI',
  'task.copyForAiHint': 'Copy a prompt with the path to the task file',
  'task.copied': 'Copied',
  'task.closeEsc': 'Close (Esc)',
  'task.titlePlaceholder': 'Task title',
  'task.description': 'Description',
  'task.descriptionPlaceholder': 'What is already known, links, constraints…',
  'task.questions': 'Questions from AI',
  'task.progress': '{a} of {n}',
  'task.noQuestionsTitle': 'No questions yet',
  'task.noQuestionsText': 'When the AI lacks a decision it adds questions to this task — they will show up here.',
  'task.status': 'Status',
  'task.complexity': 'Complexity',
  'task.notRated': 'Not rated yet. The AI sets it while planning.',
  'task.file': 'File',
  'task.copyPath': 'Copy path',
  'task.created': 'Created',
  'task.updated': 'Updated',
  'task.deleteConfirm': 'Delete this task for good?',
  'task.delete': 'Delete task',
  'task.yes': 'Yes',
  'task.no': 'No',
  'task.ownAnswer': 'Or your own answer…',
  'task.answer': 'Your answer…',
  'task.saveFailed': 'Could not save',

  // статусы
  'status.dialog': 'Statuses',
  'status.hint1': 'The type tells the AI what to do with a task: Idea, Planing, InWork, Closed or Hidden. The description explains this particular column.',
  'status.hint2': 'Reorder columns by dragging ⠿ here or a column header on the board.',
  'status.dragRow': 'Drag to reorder',
  'status.titleOf': 'Title of {id}',
  'status.kindOf': 'Type of {id}',
  'status.descriptionOf': 'Description of {id}',
  'status.deleteHint': 'Delete status',
  'status.moveTasksFirst': 'Move the tasks out first',
  'status.newId': 'Status id',
  'status.newIdPlaceholder': 'latin id, e.g. review',
  'status.newTitle': 'New status title',
  'status.newKind': 'New status type',
  'status.newDescription': 'New status description',
  'status.emptyDescription': 'An empty description takes the text of the {kind} type.',

  // главный процесс
  'main.pickTitle': 'Project folder',
  'main.pickButton': 'Open',
  'err.folderNotFound': 'Folder not found',
  'err.unknownStatus': 'Unknown status',
  'err.unknownKind': 'Unknown type',
  'err.titleRequired': 'A title is required',
  'err.taskNotFound': 'Task not found',
  'err.pollNotFound': 'Question not found',
  'err.boolAnswer': 'The answer must be yes or no',
  'err.textAnswer': 'The answer must be text',
  'err.badAnswer': 'Invalid answer',
  'err.badMove': 'Invalid move',
  'err.badStatus': 'Invalid status',
  'err.taskMoved': 'The task is already in another column',
  'err.settingsBroken': 'settings.json is damaged. Fix the file.',
  'err.statusIdFormat': 'Id: a lowercase latin letter, then letters, digits and _',
  'err.nameTaken': 'This name is reserved',
  'err.statusExists': 'This status already exists',
  'err.lastStatus': 'The last status cannot be deleted',
  'err.statusNotEmpty': 'Move the tasks out of this status first',
  'err.projectClosed': 'No project is open',
  'err.taskBroken': '{file} is damaged. Fix the file — the app does not overwrite it.',
  'err.boardBroken': 'board.json is unreadable — card order was rebuilt.',
  'err.rootObject': 'the root must be an object',
  'err.read': 'read error',
  'err.write': 'could not write the file',
  'err.duplicate': '{file} is in both tasks/ and archive/. Delete the extra one.',

  // INDEX.md
  'index.title': '{name} — task index',
  'index.generated': 'Generated by AiTrack on every change. Do not edit it — edit the task files.',
  'index.where': 'Active tasks: tasks/<id>.json. Closed and hidden: archive/<id>.json, only counted here.',
  'index.marks': 'Marks: `5lev` — complexity, `?2` — waiting for two answers from a person, `answered 3/3` — the person answered everything.',
  'index.answered': 'answered {n}/{n}',
  'index.closed': 'In archive/. Open by id only if the person asks.',
  'index.hidden': 'Hidden from AI. Do not open or take into account unless the person asks.',
  'index.broken': 'Damaged files',

  // статусы по умолчанию
  'kind.idea.title': 'Idea',
  'kind.planing.title': 'Planning',
  'kind.inwork.title': 'In progress',
  'kind.closed.title': 'Done',
  'kind.hidden.title': 'Hidden',
  'kind.idea.description': 'A new thought. Do not implement or write a plan. Ask at most one question, and only if it is unclear what this is about.',
  'kind.planing.description': 'Do not do the task. Plan it and ask questions in polls if a decision is impossible without the person.',
  'kind.inwork.description': 'Do the task. Ask questions only if the work cannot continue without them.',
  'kind.closed.description': 'Done. Do not open or change it unless the person asks.',
  'kind.hidden.description': 'Hidden from AI. Do not open, change or take these tasks into account unless the person asks.'
}

export type MsgKey = keyof typeof en

const ru: Record<MsgKey, string> = {
  'common.failed': 'Не получилось',
  'common.close': 'Закрыть',
  'common.cancel': 'Отмена',
  'common.delete': 'Удалить',
  'common.add': 'Добавить',
  'common.title': 'Название',
  'common.untitled': 'Без названия',
  'boot.noApi': 'Запустите AiTrack через npm start',

  'welcome.projects': 'Проекты',
  'welcome.noteBefore': 'Проект — это папка. Задачи лежат в ней в',
  'welcome.noteAfter': ', их читают и люди, и ИИ.',
  'welcome.keyOpen': 'открыть папку',
  'welcome.keySearch': 'поиск',
  'welcome.language': 'Язык',
  'theme.toLight': 'Светлая тема',
  'theme.toDark': 'Тёмная тема',
  'welcome.heroTitle': 'Добро пожаловать в AiTrack',
  'welcome.heroText1': 'Откройте папку проекта — в ней появится доска задач.',
  'welcome.heroText2': 'ИИ будет читать задачи и дописывать вопросы прямо в карточки.',
  'welcome.heroTile': 'Открыть или создать папку',
  'welcome.search': 'Поиск проектов',
  'welcome.openFolder': 'Открыть папку',
  'welcome.nothingFound': 'Ничего не нашлось по «{q}»',
  'welcome.actions': 'Действия',
  'welcome.open': 'Открыть',
  'welcome.forget': 'Убрать из списка',
  'welcome.openFailed': 'Не получилось открыть папку',
  'ago.now': 'только что',
  'ago.min': '{n} мин назад',
  'ago.hour': '{n} ч назад',
  'ago.yesterday': 'вчера',
  'ago.day': '{n} дн назад',

  'board.toProjects': 'К выбору проекта',
  'board.statuses': 'Статусы',
  'board.reveal': 'Открыть .aitrack',
  'board.openOther': 'Открыть другую папку',
  'board.closeProject': 'Закрыть проект',
  'board.recent': 'Недавние',
  'board.fileKept': '{error}. Файл не перезаписан.',
  'board.dragColumn': 'Перетащите, чтобы поменять порядок колонок',
  'board.renameColumn': 'Переименовать колонку',
  'board.copyStatusForAi': 'Скопировать статус для ИИ-агента: путь к AGENTS.md и файлы задач',
  'board.openTask': 'Открыть задачу',
  'board.addTask': '+ Добавить задачу',
  'board.taskTitle': 'Название задачи',
  'board.questions': '{a}/{n} {word}',

  'task.dialog': 'Задача {id}',
  'task.copyForAi': 'Скопировать для ИИ',
  'task.copyForAiHint': 'Скопировать промпт с путём к файлу задачи',
  'task.copied': 'Скопировано',
  'task.closeEsc': 'Закрыть (Esc)',
  'task.titlePlaceholder': 'Название задачи',
  'task.description': 'Описание',
  'task.descriptionPlaceholder': 'Что уже известно, ссылки, ограничения…',
  'task.questions': 'Вопросы от ИИ',
  'task.progress': '{a} из {n}',
  'task.noQuestionsTitle': 'Вопросов пока нет',
  'task.noQuestionsText': 'Когда ИИ не хватит решений, он допишет вопросы в эту задачу — они появятся здесь.',
  'task.status': 'Статус',
  'task.complexity': 'Сложность',
  'task.notRated': 'Не оценена. ИИ проставит при планировании.',
  'task.file': 'Файл',
  'task.copyPath': 'Скопировать путь',
  'task.created': 'Создана',
  'task.updated': 'Изменена',
  'task.deleteConfirm': 'Удалить задачу без возврата?',
  'task.delete': 'Удалить задачу',
  'task.yes': 'Да',
  'task.no': 'Нет',
  'task.ownAnswer': 'Или свой ответ…',
  'task.answer': 'Ваш ответ…',
  'task.saveFailed': 'Не получилось сохранить',

  'status.dialog': 'Статусы',
  'status.hint1': 'Тип говорит ИИ, что делать с задачей: Idea, Planing, InWork, Closed или Hidden. Описание — пояснение именно этой колонки.',
  'status.hint2': 'Порядок колонок меняется перетаскиванием за ⠿ или за заголовок колонки на доске.',
  'status.dragRow': 'Перетащите, чтобы поменять порядок',
  'status.titleOf': 'Название {id}',
  'status.kindOf': 'Тип {id}',
  'status.descriptionOf': 'Описание {id}',
  'status.deleteHint': 'Удалить статус',
  'status.moveTasksFirst': 'Сначала перенесите задачи',
  'status.newId': 'Id статуса',
  'status.newIdPlaceholder': 'id латиницей, например review',
  'status.newTitle': 'Название нового статуса',
  'status.newKind': 'Тип нового статуса',
  'status.newDescription': 'Описание нового статуса',
  'status.emptyDescription': 'Пустое описание возьмёт текст типа {kind}.',

  'main.pickTitle': 'Папка проекта',
  'main.pickButton': 'Открыть',
  'err.folderNotFound': 'Папка не найдена',
  'err.unknownStatus': 'Неизвестный статус',
  'err.unknownKind': 'Неизвестный тип',
  'err.titleRequired': 'Нужно название',
  'err.taskNotFound': 'Задача не найдена',
  'err.pollNotFound': 'Опрос не найден',
  'err.boolAnswer': 'Нужен ответ да или нет',
  'err.textAnswer': 'Нужен текст',
  'err.badAnswer': 'Некорректный ответ',
  'err.badMove': 'Некорректное перемещение',
  'err.badStatus': 'Некорректный статус',
  'err.taskMoved': 'Задача уже в другой колонке',
  'err.settingsBroken': 'settings.json повреждён. Исправьте файл.',
  'err.statusIdFormat': 'Id: латиница с маленькой буквы, дальше буквы, цифры и _',
  'err.nameTaken': 'Это имя занято',
  'err.statusExists': 'Такой статус уже есть',
  'err.lastStatus': 'Последний статус удалить нельзя',
  'err.statusNotEmpty': 'Сначала перенесите задачи из этого статуса',
  'err.projectClosed': 'Проект не открыт',
  'err.taskBroken': '{file} повреждён. Исправьте файл, приложение его не перезаписывает.',
  'err.boardBroken': 'board.json не читается — порядок карточек собран заново.',
  'err.rootObject': 'в корне нужен объект',
  'err.read': 'ошибка чтения',
  'err.write': 'не удалось записать файл',
  'err.duplicate': '{file} лежит и в tasks/, и в archive/. Удалите лишний.',

  'index.title': '{name} — индекс задач',
  'index.generated': 'Файл генерирует AiTrack при каждом изменении. Не редактируй его — меняй файлы задач.',
  'index.where': 'Активные задачи: tasks/<id>.json. Закрытые и скрытые: archive/<id>.json, здесь только их число.',
  'index.marks': 'Метки: `5lev` — сложность, `?2` — ждёт двух ответов человека, `ответы 3/3` — человек ответил на все вопросы.',
  'index.answered': 'ответы {n}/{n}',
  'index.closed': 'Лежат в archive/. Открывай по id, только если человек попросил.',
  'index.hidden': 'Скрыто от ИИ. Не открывай и не учитывай, пока человек сам не попросит.',
  'index.broken': 'Битые файлы',

  'kind.idea.title': 'Идея',
  'kind.planing.title': 'Планирование',
  'kind.inwork.title': 'В работе',
  'kind.closed.title': 'Закрыто',
  'kind.hidden.title': 'Скрыто',
  'kind.idea.description': 'Новая мысль. Не реализовывать и не расписывать план. Один вопрос можно задать, только если без него непонятно, о чём речь.',
  'kind.planing.description': 'Не делать задачу. Спланировать и задать вопросы в polls, если без ответа человека нельзя решить.',
  'kind.inwork.description': 'Делать задачу. Вопросы задавать только если без них работу нельзя продолжить.',
  'kind.closed.description': 'Готово. Не открывать и не менять, пока человек сам не попросит.',
  'kind.hidden.description': 'Скрыто от ИИ. Не открывать, не менять и не учитывать эти задачи, пока человек сам не попросит.'
}

const DICTS: Record<Lang, Record<MsgKey, string>> = { en, ru }

let current: Lang = DEFAULT_LANG

export function setLang(lang: Lang): void {
  current = lang
}

export function getLang(): Lang {
  return current
}

export function t(key: MsgKey, params?: Record<string, string | number>, lang: Lang = current): string {
  let text = DICTS[lang][key] ?? en[key]
  if (params) for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value))
  return text
}

/** Локаль для Intl */
export function locale(lang: Lang = current): string {
  return lang === 'ru' ? 'ru-RU' : 'en-US'
}

/** Ошибка из ipcRenderer.invoke приходит с префиксом «Error invoking remote method …» — убираем его. */
export function errorText(reason: unknown, fallback: MsgKey = 'common.failed'): string {
  if (!(reason instanceof Error) || !reason.message) return t(fallback)
  return reason.message.replace(/^Error invoking remote method '[^']*':\s*/, '').replace(/^Error:\s*/, '')
}
