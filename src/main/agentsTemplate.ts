import { getLang, type Lang } from '../../shared/i18n'

export function agentsMd(lang: Lang = getLang()): string {
  return lang === 'ru' ? RU : EN
}

const EN = `# AiTrack

This project's task board. People move tasks between columns; the AI clarifies them with questions and reads the answers here.
The app creates this file and rewrites it when the project is opened — do not edit it.

## Where to start

1. Read INDEX.md — every active task on one line: id, complexity, open questions, title.
2. Open only the file you need: tasks/<id>.json. Do not read all tasks one by one.
3. archive/ holds tasks from closed and hidden columns. Do not open them unless the person asks.

## Files

- INDEX.md — table of contents of the board. Generated automatically, do not edit.
- tasks/DEV-1.json — an active task. Its path does not change when the task moves between columns.
- archive/DEV-3.json — a task in a column of kind closed or hidden. The app moves files there and back by itself.
- settings.json — project name, columns (statuses) and nextNumber. Not tasks.
- board.json — only the order of cards in columns. Do not touch it: the app maintains it.
- AGENTS.md — these instructions.

## Columns and their kind

Columns are described in settings.json, field statuses: the key is the status id, inside are title, kind, description, order.
A task's status is the status field in its file; it must match the id of one of the columns. Do not invent statuses.
kind tells you what to do with the task; description explains this particular column — take it into account too.

- idea — a new thought. Do not implement or write a plan. Ask at most one question, and only if it is unclear what this is about.
- planing — do not do the task. Plan it, estimate complexity and ask questions in polls if a decision is impossible without the person.
- inwork — do the task. Ask questions only if the work cannot continue without them.
- closed — done. Do not open or change it unless the person asks.
- hidden — hidden from you. Do not open, change or take these tasks into account unless the person asks. It is not a secret, just noise you do not need.

## Changing the status

Change the status field in the task file. Do not move the file: if the new status is closed or hidden, the app moves it to archive/ by itself.
The task goes to the end of the new column.

## New task

Take the number from settings.json → nextNumber, create tasks/DEV-<number>.json and increase nextNumber by 1.
The file name and the id field match. The app adds the task to the board by itself.

## Task format

{
  "id": "DEV-1",
  "title": "Short title",
  "description": "What is already known. May be an empty string.",
  "status": "planing",
  "createdAt": "2026-12-10T00:00:00.000Z",
  "complexity": 5,
  "complexityReason": "Lots of code, may affect neighbouring screens",
  "polls": {}
}

Write valid JSON in UTF-8. Do not remove fields you do not know. Change only the file of your task.
Re-read the file before writing: the person may have answered or edited the text — keep their changes.

## Complexity

An integer from 1 to 10. Set it while planing, once you understand the task. It rates two things at once: how much has to change and how likely it is to break what already works.

- 1–2 — a small fix: text, style, one function, almost no risk.
- 3–4 — a local change in one place, clear boundaries.
- 5–6 — a noticeable change: several files or a new module, needs careful checking.
- 7 — a big task: a whole module reworked, touches neighbouring parts.
- 8 — a significant part of the app has to be rewritten or the approach changed.
- 9 — almost a rewrite: many connected parts, high risk.
- 10 — the foundation or almost the whole app changes.

When in doubt, rate higher. Next to it write complexityReason: one sentence to the point, where the risk is or what takes a lot of code. For example: "May break the database", "Touches payments". Not an empty "hard".

## Questions: polls

If a decision is missing, do not invent the answer for the person. Add a question to polls and save the file — the board updates by itself.

polls is an object; the key is a short latin id.

- type "bool" — yes or no. answer: true, false or null.
- type "string" — a number or text. answer: a string or null.
- options — an optional list of ready answers as strings. If the answer can be picked, offer options.
- hint — an optional hint.

null means the person has not answered yet. Do not overwrite a filled answer; add new questions under new keys.
In INDEX.md the mark ?2 means "waiting for two answers", and "answered 3/3" means the person answered everything — you can continue.

"polls": {
  "dark_theme": { "question": "Dark theme only?", "type": "bool", "answer": null },
  "who_runs": {
    "question": "Who will run it?",
    "type": "string",
    "answer": null,
    "options": ["Me", "Someone else", "Not decided yet"]
  }
}
`

const RU = `# AiTrack

Доска задач этого проекта. Люди двигают задачи между колонками, ИИ уточняет их вопросами и читает ответы отсюда.
Файл создаёт приложение и перезаписывает при открытии проекта — свои правки сюда не вноси.

## С чего начать

1. Прочитай INDEX.md — там все активные задачи одной строкой: id, сложность, открытые вопросы, название.
2. Открой только нужный файл: tasks/<id>.json. Не читай все задачи подряд.
3. В archive/ лежат задачи закрытых и скрытых колонок. Не открывай их, пока человек сам не попросит.

## Файлы

- INDEX.md — оглавление доски. Генерируется автоматически, не редактируй.
- tasks/DEV-1.json — активная задача. Путь не меняется, когда задачу двигают между колонками.
- archive/DEV-3.json — задача в колонке с kind closed или hidden. Приложение переносит файлы туда и обратно само.
- settings.json — имя проекта, колонки (statuses) и nextNumber. Это не задачи.
- board.json — только порядок карточек в колонках. Не трогай: приложение ведёт его само.
- AGENTS.md — эти инструкции.

## Колонки и их kind

Колонки описаны в settings.json, поле statuses: ключ — id статуса, внутри title, kind, description, order.
Статус задачи — поле status в её файле, оно должно совпадать с id одной из колонок. Не придумывай статусов, которых нет.
kind говорит, что с задачей делать; description — пояснение именно этой колонки, учитывай и его.

- idea — новая мысль. Не реализовывать и не расписывать план. Один вопрос можно задать, только если без него непонятно, о чём речь.
- planing — не делать задачу. Спланировать, оценить сложность и задать вопросы в polls, если без ответа человека нельзя решить.
- inwork — делать задачу. Вопросы задавать только если без них работу нельзя продолжить.
- closed — готово. Не открывать и не менять, пока человек сам не попросит.
- hidden — скрыто от тебя. Не открывать, не менять и не учитывать эти задачи, пока человек сам не попросит. Это не секрет — просто лишнее для твоего контекста.

## Как сменить статус

Поменяй поле status в файле задачи. Файл никуда не переноси: если новый статус closed или hidden, приложение само уберёт его в archive/.
Задача встанет в конец новой колонки.

## Новая задача

Возьми номер из settings.json → nextNumber, создай tasks/DEV-<номер>.json и увеличь nextNumber на 1.
Имя файла и поле id совпадают. Приложение само добавит задачу на доску.

## Формат задачи

{
  "id": "DEV-1",
  "title": "Короткое название",
  "description": "Что уже известно. Можно пустую строку.",
  "status": "planing",
  "createdAt": "2026-12-10T00:00:00.000Z",
  "complexity": 5,
  "complexityReason": "Много кода, риск задеть смежные экраны",
  "polls": {}
}

Пиши валидный JSON в UTF-8. Чужие поля не удаляй. Меняй только файл своей задачи.
Перед записью перечитай файл: человек мог успеть ответить или поменять текст — оставь его правки.

## Сложность complexity

Целое число от 1 до 10. Ставь при планировании, когда разобрался с задачей. Это оценка сразу двух вещей: сколько придётся изменить и как велик риск сломать то, что уже работает.

- 1–2 — мелкая правка: текст, стиль, одна функция, риск почти нулевой.
- 3–4 — локальное изменение в одном месте, границы понятны.
- 5–6 — заметная доработка: несколько файлов или новый узел, нужно аккуратно проверить.
- 7 — крупная задача: переделка узла целиком, задевает смежные части.
- 8 — придётся переписать значительную часть приложения или сменить подход.
- 9 — почти переписывание: много связанных частей, высокий риск.
- 10 — меняется фундамент или почти всё приложение.

Сомневаешься — ставь больше. Рядом впиши complexityReason: одна фраза по делу, где риск или что займёт много кода. Например: "Может отвалиться БД", "Трогаем оплату". Не пустое "сложно".

## Вопросы polls

Не хватает решения — не выдумывай ответ за человека. Допиши вопрос в polls и сохрани файл, доска обновится сама.

polls — объект, ключ — короткий id латиницей.

- type "bool" — да или нет. answer: true, false или null.
- type "string" — число или текст. answer: строка или null.
- options — необязательный список готовых ответов строками. Если ответ можно выбрать, предложи варианты.
- hint — необязательная подсказка.

null — человек ещё не ответил. Уже заполненный answer не затирай, новые вопросы добавляй новыми ключами.
В INDEX.md метка ?2 значит «ждёт двух ответов», а «ответы 3/3» — человек ответил на всё, можно продолжать.

"polls": {
  "dark_theme": { "question": "Делать только тёмную тему?", "type": "bool", "answer": null },
  "who_runs": {
    "question": "Кто будет запускать?",
    "type": "string",
    "answer": null,
    "options": ["Сам", "Делегирую", "Пока не решил"]
  }
}
`
