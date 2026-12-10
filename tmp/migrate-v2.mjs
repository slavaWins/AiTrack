// src/main/project.ts
import { watch } from "fs";
import { access, mkdir, readdir, readFile, rename, rmdir, stat, unlink, writeFile } from "fs/promises";
import { basename, join, resolve } from "path";

// shared/types.ts
var STATUS_KINDS = ["idea", "planing", "inwork", "closed"];
var DEFAULT_STATUS_ORDER = ["idea", "planing", "inwork", "closed"];
var DEFAULT_STATUSES = {
  idea: {
    title: "\u0418\u0434\u0435\u044F",
    kind: "idea",
    description: "\u041D\u043E\u0432\u0430\u044F \u043C\u044B\u0441\u043B\u044C. \u041D\u0435 \u0440\u0435\u0430\u043B\u0438\u0437\u043E\u0432\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u0440\u0430\u0441\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043F\u043B\u0430\u043D. \u041E\u0434\u0438\u043D \u0432\u043E\u043F\u0440\u043E\u0441 \u043C\u043E\u0436\u043D\u043E \u0437\u0430\u0434\u0430\u0442\u044C, \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0435\u0433\u043E \u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u043E \u0447\u0451\u043C \u0440\u0435\u0447\u044C.",
    order: 0
  },
  planing: {
    title: "\u041F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
    kind: "planing",
    description: "\u041D\u0435 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0421\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0438 \u0437\u0430\u0434\u0430\u0442\u044C \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0432 polls, \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043E\u0442\u0432\u0435\u0442\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u0440\u0435\u0448\u0438\u0442\u044C.",
    order: 1
  },
  inwork: {
    title: "\u0412 \u0440\u0430\u0431\u043E\u0442\u0435",
    kind: "inwork",
    description: "\u0414\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u0437\u0430\u0434\u0430\u0432\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0438\u0445 \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0435\u043B\u044C\u0437\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C.",
    order: 2
  },
  closed: {
    title: "\u0417\u0430\u043A\u0440\u044B\u0442\u043E",
    kind: "closed",
    description: "\u0413\u043E\u0442\u043E\u0432\u043E. \u041D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u043C\u0435\u043D\u044F\u0442\u044C, \u043F\u043E\u043A\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0441\u0430\u043C \u043D\u0435 \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u0442.",
    order: 3
  }
};
function isStatus(value) {
  return typeof value === "string" && /^[a-z][a-z0-9_]{0,31}$/.test(value);
}
function isKind(value) {
  return typeof value === "string" && STATUS_KINDS.includes(value);
}

// src/main/agentsTemplate.ts
var AGENTS_MD = `# AiTrack

\u0414\u043E\u0441\u043A\u0430 \u0437\u0430\u0434\u0430\u0447 \u044D\u0442\u043E\u0433\u043E \u043F\u0440\u043E\u0435\u043A\u0442\u0430. \u041B\u044E\u0434\u0438 \u0434\u0432\u0438\u0433\u0430\u044E\u0442 \u0437\u0430\u0434\u0430\u0447\u0438 \u043C\u0435\u0436\u0434\u0443 \u043A\u043E\u043B\u043E\u043D\u043A\u0430\u043C\u0438, \u0418\u0418 \u0443\u0442\u043E\u0447\u043D\u044F\u0435\u0442 \u0438\u0445 \u0432\u043E\u043F\u0440\u043E\u0441\u0430\u043C\u0438 \u0438 \u0447\u0438\u0442\u0430\u0435\u0442 \u043E\u0442\u0432\u0435\u0442\u044B \u043E\u0442\u0441\u044E\u0434\u0430.
\u0424\u0430\u0439\u043B \u0441\u043E\u0437\u0434\u0430\u0451\u0442 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0438 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442 \u043F\u0440\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0438 \u043F\u0440\u043E\u0435\u043A\u0442\u0430 \u2014 \u0441\u0432\u043E\u0438 \u043F\u0440\u0430\u0432\u043A\u0438 \u0441\u044E\u0434\u0430 \u043D\u0435 \u0432\u043D\u043E\u0441\u0438.

## \u0421 \u0447\u0435\u0433\u043E \u043D\u0430\u0447\u0430\u0442\u044C

1. \u041F\u0440\u043E\u0447\u0438\u0442\u0430\u0439 INDEX.md \u2014 \u0442\u0430\u043C \u0432\u0441\u0435 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043E\u0434\u043D\u043E\u0439 \u0441\u0442\u0440\u043E\u043A\u043E\u0439: id, \u0441\u043B\u043E\u0436\u043D\u043E\u0441\u0442\u044C, \u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B, \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435.
2. \u041E\u0442\u043A\u0440\u043E\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u043D\u0443\u0436\u043D\u044B\u0439 \u0444\u0430\u0439\u043B: tasks/<id>.json. \u041D\u0435 \u0447\u0438\u0442\u0430\u0439 \u0432\u0441\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043F\u043E\u0434\u0440\u044F\u0434.
3. \u0417\u0430\u043A\u0440\u044B\u0442\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043B\u0435\u0436\u0430\u0442 \u0432 archive/. \u041D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0439 \u0438\u0445, \u043F\u043E\u043A\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0441\u0430\u043C \u043D\u0435 \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u0442.

## \u0424\u0430\u0439\u043B\u044B

- INDEX.md \u2014 \u043E\u0433\u043B\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0434\u043E\u0441\u043A\u0438. \u0413\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438, \u043D\u0435 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0439.
- tasks/DEV-1.json \u2014 \u0430\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430. \u041F\u0443\u0442\u044C \u043D\u0435 \u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F, \u043A\u043E\u0433\u0434\u0430 \u0437\u0430\u0434\u0430\u0447\u0443 \u0434\u0432\u0438\u0433\u0430\u044E\u0442 \u043C\u0435\u0436\u0434\u0443 \u043A\u043E\u043B\u043E\u043D\u043A\u0430\u043C\u0438.
- archive/DEV-3.json \u2014 \u0437\u0430\u0434\u0430\u0447\u0430 \u0432 \u043A\u043E\u043B\u043E\u043D\u043A\u0435 \u0441 kind closed. \u041F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u043F\u0435\u0440\u0435\u043D\u043E\u0441\u0438\u0442 \u0444\u0430\u0439\u043B \u0442\u0443\u0434\u0430 \u0441\u0430\u043C\u043E.
- settings.json \u2014 \u0438\u043C\u044F \u043F\u0440\u043E\u0435\u043A\u0442\u0430, \u043A\u043E\u043B\u043E\u043D\u043A\u0438 (statuses) \u0438 nextNumber. \u042D\u0442\u043E \u043D\u0435 \u0437\u0430\u0434\u0430\u0447\u0438.
- board.json \u2014 \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0432 \u043A\u043E\u043B\u043E\u043D\u043A\u0430\u0445. \u041D\u0435 \u0442\u0440\u043E\u0433\u0430\u0439: \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0432\u0435\u0434\u0451\u0442 \u0435\u0433\u043E \u0441\u0430\u043C\u043E.
- AGENTS.md \u2014 \u044D\u0442\u0438 \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438.

## \u041A\u043E\u043B\u043E\u043D\u043A\u0438 \u0438 \u0438\u0445 kind

\u041A\u043E\u043B\u043E\u043D\u043A\u0438 \u043E\u043F\u0438\u0441\u0430\u043D\u044B \u0432 settings.json, \u043F\u043E\u043B\u0435 statuses: \u043A\u043B\u044E\u0447 \u2014 id \u0441\u0442\u0430\u0442\u0443\u0441\u0430, \u0432\u043D\u0443\u0442\u0440\u0438 title, kind, description, order.
\u0421\u0442\u0430\u0442\u0443\u0441 \u0437\u0430\u0434\u0430\u0447\u0438 \u2014 \u043F\u043E\u043B\u0435 status \u0432 \u0435\u0451 \u0444\u0430\u0439\u043B\u0435, \u043E\u043D\u043E \u0434\u043E\u043B\u0436\u043D\u043E \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0442\u044C \u0441 id \u043E\u0434\u043D\u043E\u0439 \u0438\u0437 \u043A\u043E\u043B\u043E\u043D\u043E\u043A. \u041D\u0435 \u043F\u0440\u0438\u0434\u0443\u043C\u044B\u0432\u0430\u0439 \u0441\u0442\u0430\u0442\u0443\u0441\u043E\u0432, \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u043D\u0435\u0442.
kind \u0433\u043E\u0432\u043E\u0440\u0438\u0442, \u0447\u0442\u043E \u0441 \u0437\u0430\u0434\u0430\u0447\u0435\u0439 \u0434\u0435\u043B\u0430\u0442\u044C; description \u2014 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u0438\u0435 \u0438\u043C\u0435\u043D\u043D\u043E \u044D\u0442\u043E\u0439 \u043A\u043E\u043B\u043E\u043D\u043A\u0438, \u0443\u0447\u0438\u0442\u044B\u0432\u0430\u0439 \u0438 \u0435\u0433\u043E.

- idea \u2014 \u043D\u043E\u0432\u0430\u044F \u043C\u044B\u0441\u043B\u044C. \u041D\u0435 \u0440\u0435\u0430\u043B\u0438\u0437\u043E\u0432\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u0440\u0430\u0441\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043F\u043B\u0430\u043D. \u041E\u0434\u0438\u043D \u0432\u043E\u043F\u0440\u043E\u0441 \u043C\u043E\u0436\u043D\u043E \u0437\u0430\u0434\u0430\u0442\u044C, \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0435\u0433\u043E \u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u043E \u0447\u0451\u043C \u0440\u0435\u0447\u044C.
- planing \u2014 \u043D\u0435 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0421\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C, \u043E\u0446\u0435\u043D\u0438\u0442\u044C \u0441\u043B\u043E\u0436\u043D\u043E\u0441\u0442\u044C \u0438 \u0437\u0430\u0434\u0430\u0442\u044C \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0432 polls, \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043E\u0442\u0432\u0435\u0442\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u0440\u0435\u0448\u0438\u0442\u044C.
- inwork \u2014 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u0437\u0430\u0434\u0430\u0432\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0438\u0445 \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0435\u043B\u044C\u0437\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C.
- closed \u2014 \u0433\u043E\u0442\u043E\u0432\u043E. \u041D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u043C\u0435\u043D\u044F\u0442\u044C, \u043F\u043E\u043A\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0441\u0430\u043C \u043D\u0435 \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u0442.

## \u041A\u0430\u043A \u0441\u043C\u0435\u043D\u0438\u0442\u044C \u0441\u0442\u0430\u0442\u0443\u0441

\u041F\u043E\u043C\u0435\u043D\u044F\u0439 \u043F\u043E\u043B\u0435 status \u0432 \u0444\u0430\u0439\u043B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438. \u0424\u0430\u0439\u043B \u043D\u0438\u043A\u0443\u0434\u0430 \u043D\u0435 \u043F\u0435\u0440\u0435\u043D\u043E\u0441\u0438: \u0435\u0441\u043B\u0438 \u043D\u043E\u0432\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0437\u0430\u043A\u0440\u044B\u0442\u044B\u0439, \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0441\u0430\u043C\u043E \u0443\u0431\u0435\u0440\u0451\u0442 \u0435\u0433\u043E \u0432 archive/.
\u0417\u0430\u0434\u0430\u0447\u0430 \u0432\u0441\u0442\u0430\u043D\u0435\u0442 \u0432 \u043A\u043E\u043D\u0435\u0446 \u043D\u043E\u0432\u043E\u0439 \u043A\u043E\u043B\u043E\u043D\u043A\u0438.

## \u041D\u043E\u0432\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430

\u0412\u043E\u0437\u044C\u043C\u0438 \u043D\u043E\u043C\u0435\u0440 \u0438\u0437 settings.json \u2192 nextNumber, \u0441\u043E\u0437\u0434\u0430\u0439 tasks/DEV-<\u043D\u043E\u043C\u0435\u0440>.json \u0438 \u0443\u0432\u0435\u043B\u0438\u0447\u044C nextNumber \u043D\u0430 1.
\u0418\u043C\u044F \u0444\u0430\u0439\u043B\u0430 \u0438 \u043F\u043E\u043B\u0435 id \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442. \u041F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0441\u0430\u043C\u043E \u0434\u043E\u0431\u0430\u0432\u0438\u0442 \u0437\u0430\u0434\u0430\u0447\u0443 \u043D\u0430 \u0434\u043E\u0441\u043A\u0443.

## \u0424\u043E\u0440\u043C\u0430\u0442 \u0437\u0430\u0434\u0430\u0447\u0438

{
  "id": "DEV-1",
  "title": "\u041A\u043E\u0440\u043E\u0442\u043A\u043E\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435",
  "description": "\u0427\u0442\u043E \u0443\u0436\u0435 \u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E. \u041C\u043E\u0436\u043D\u043E \u043F\u0443\u0441\u0442\u0443\u044E \u0441\u0442\u0440\u043E\u043A\u0443.",
  "status": "planing",
  "createdAt": "2026-12-10T00:00:00.000Z",
  "complexity": 5,
  "complexityReason": "\u041C\u043D\u043E\u0433\u043E \u043A\u043E\u0434\u0430, \u0440\u0438\u0441\u043A \u0437\u0430\u0434\u0435\u0442\u044C \u0441\u043C\u0435\u0436\u043D\u044B\u0435 \u044D\u043A\u0440\u0430\u043D\u044B",
  "polls": {}
}

\u041F\u0438\u0448\u0438 \u0432\u0430\u043B\u0438\u0434\u043D\u044B\u0439 JSON \u0432 UTF-8. \u0427\u0443\u0436\u0438\u0435 \u043F\u043E\u043B\u044F \u043D\u0435 \u0443\u0434\u0430\u043B\u044F\u0439. \u041C\u0435\u043D\u044F\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u0444\u0430\u0439\u043B \u0441\u0432\u043E\u0435\u0439 \u0437\u0430\u0434\u0430\u0447\u0438.
\u041F\u0435\u0440\u0435\u0434 \u0437\u0430\u043F\u0438\u0441\u044C\u044E \u043F\u0435\u0440\u0435\u0447\u0438\u0442\u0430\u0439 \u0444\u0430\u0439\u043B: \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u043C\u043E\u0433 \u0443\u0441\u043F\u0435\u0442\u044C \u043E\u0442\u0432\u0435\u0442\u0438\u0442\u044C \u0438\u043B\u0438 \u043F\u043E\u043C\u0435\u043D\u044F\u0442\u044C \u0442\u0435\u043A\u0441\u0442 \u2014 \u043E\u0441\u0442\u0430\u0432\u044C \u0435\u0433\u043E \u043F\u0440\u0430\u0432\u043A\u0438.

## \u0421\u043B\u043E\u0436\u043D\u043E\u0441\u0442\u044C complexity

\u0426\u0435\u043B\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u043E\u0442 1 \u0434\u043E 10. \u0421\u0442\u0430\u0432\u044C \u043F\u0440\u0438 \u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0438, \u043A\u043E\u0433\u0434\u0430 \u0440\u0430\u0437\u043E\u0431\u0440\u0430\u043B\u0441\u044F \u0441 \u0437\u0430\u0434\u0430\u0447\u0435\u0439. \u042D\u0442\u043E \u043E\u0446\u0435\u043D\u043A\u0430 \u0441\u0440\u0430\u0437\u0443 \u0434\u0432\u0443\u0445 \u0432\u0435\u0449\u0435\u0439: \u0441\u043A\u043E\u043B\u044C\u043A\u043E \u043F\u0440\u0438\u0434\u0451\u0442\u0441\u044F \u0438\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u0438 \u043A\u0430\u043A \u0432\u0435\u043B\u0438\u043A \u0440\u0438\u0441\u043A \u0441\u043B\u043E\u043C\u0430\u0442\u044C \u0442\u043E, \u0447\u0442\u043E \u0443\u0436\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442.

- 1\u20132 \u2014 \u043C\u0435\u043B\u043A\u0430\u044F \u043F\u0440\u0430\u0432\u043A\u0430: \u0442\u0435\u043A\u0441\u0442, \u0441\u0442\u0438\u043B\u044C, \u043E\u0434\u043D\u0430 \u0444\u0443\u043D\u043A\u0446\u0438\u044F, \u0440\u0438\u0441\u043A \u043F\u043E\u0447\u0442\u0438 \u043D\u0443\u043B\u0435\u0432\u043E\u0439.
- 3\u20134 \u2014 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435 \u0432 \u043E\u0434\u043D\u043E\u043C \u043C\u0435\u0441\u0442\u0435, \u0433\u0440\u0430\u043D\u0438\u0446\u044B \u043F\u043E\u043D\u044F\u0442\u043D\u044B.
- 5\u20136 \u2014 \u0437\u0430\u043C\u0435\u0442\u043D\u0430\u044F \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043A\u0430: \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0444\u0430\u0439\u043B\u043E\u0432 \u0438\u043B\u0438 \u043D\u043E\u0432\u044B\u0439 \u0443\u0437\u0435\u043B, \u043D\u0443\u0436\u043D\u043E \u0430\u043A\u043A\u0443\u0440\u0430\u0442\u043D\u043E \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C.
- 7 \u2014 \u043A\u0440\u0443\u043F\u043D\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430: \u043F\u0435\u0440\u0435\u0434\u0435\u043B\u043A\u0430 \u0443\u0437\u043B\u0430 \u0446\u0435\u043B\u0438\u043A\u043E\u043C, \u0437\u0430\u0434\u0435\u0432\u0430\u0435\u0442 \u0441\u043C\u0435\u0436\u043D\u044B\u0435 \u0447\u0430\u0441\u0442\u0438.
- 8 \u2014 \u043F\u0440\u0438\u0434\u0451\u0442\u0441\u044F \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u0430\u0442\u044C \u0437\u043D\u0430\u0447\u0438\u0442\u0435\u043B\u044C\u043D\u0443\u044E \u0447\u0430\u0441\u0442\u044C \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u0438\u043B\u0438 \u0441\u043C\u0435\u043D\u0438\u0442\u044C \u043F\u043E\u0434\u0445\u043E\u0434.
- 9 \u2014 \u043F\u043E\u0447\u0442\u0438 \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u044B\u0432\u0430\u043D\u0438\u0435: \u043C\u043D\u043E\u0433\u043E \u0441\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0445 \u0447\u0430\u0441\u0442\u0435\u0439, \u0432\u044B\u0441\u043E\u043A\u0438\u0439 \u0440\u0438\u0441\u043A.
- 10 \u2014 \u043C\u0435\u043D\u044F\u0435\u0442\u0441\u044F \u0444\u0443\u043D\u0434\u0430\u043C\u0435\u043D\u0442 \u0438\u043B\u0438 \u043F\u043E\u0447\u0442\u0438 \u0432\u0441\u0451 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435.

\u0421\u043E\u043C\u043D\u0435\u0432\u0430\u0435\u0448\u044C\u0441\u044F \u2014 \u0441\u0442\u0430\u0432\u044C \u0431\u043E\u043B\u044C\u0448\u0435. \u0420\u044F\u0434\u043E\u043C \u0432\u043F\u0438\u0448\u0438 complexityReason: \u043E\u0434\u043D\u0430 \u0444\u0440\u0430\u0437\u0430 \u043F\u043E \u0434\u0435\u043B\u0443, \u0433\u0434\u0435 \u0440\u0438\u0441\u043A \u0438\u043B\u0438 \u0447\u0442\u043E \u0437\u0430\u0439\u043C\u0451\u0442 \u043C\u043D\u043E\u0433\u043E \u043A\u043E\u0434\u0430. \u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: "\u041C\u043E\u0436\u0435\u0442 \u043E\u0442\u0432\u0430\u043B\u0438\u0442\u044C\u0441\u044F \u0411\u0414", "\u0422\u0440\u043E\u0433\u0430\u0435\u043C \u043E\u043F\u043B\u0430\u0442\u0443". \u041D\u0435 \u043F\u0443\u0441\u0442\u043E\u0435 "\u0441\u043B\u043E\u0436\u043D\u043E".

## \u0412\u043E\u043F\u0440\u043E\u0441\u044B polls

\u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u0440\u0435\u0448\u0435\u043D\u0438\u044F \u2014 \u043D\u0435 \u0432\u044B\u0434\u0443\u043C\u044B\u0432\u0430\u0439 \u043E\u0442\u0432\u0435\u0442 \u0437\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430. \u0414\u043E\u043F\u0438\u0448\u0438 \u0432\u043E\u043F\u0440\u043E\u0441 \u0432 polls \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438 \u0444\u0430\u0439\u043B, \u0434\u043E\u0441\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0441\u044F \u0441\u0430\u043C\u0430.

polls \u2014 \u043E\u0431\u044A\u0435\u043A\u0442, \u043A\u043B\u044E\u0447 \u2014 \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 id \u043B\u0430\u0442\u0438\u043D\u0438\u0446\u0435\u0439.

- type "bool" \u2014 \u0434\u0430 \u0438\u043B\u0438 \u043D\u0435\u0442. answer: true, false \u0438\u043B\u0438 null.
- type "string" \u2014 \u0447\u0438\u0441\u043B\u043E \u0438\u043B\u0438 \u0442\u0435\u043A\u0441\u0442. answer: \u0441\u0442\u0440\u043E\u043A\u0430 \u0438\u043B\u0438 null.
- options \u2014 \u043D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0441\u043F\u0438\u0441\u043E\u043A \u0433\u043E\u0442\u043E\u0432\u044B\u0445 \u043E\u0442\u0432\u0435\u0442\u043E\u0432 \u0441\u0442\u0440\u043E\u043A\u0430\u043C\u0438. \u0415\u0441\u043B\u0438 \u043E\u0442\u0432\u0435\u0442 \u043C\u043E\u0436\u043D\u043E \u0432\u044B\u0431\u0440\u0430\u0442\u044C, \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0438 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u044B.
- hint \u2014 \u043D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0430.

null \u2014 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0435\u0449\u0451 \u043D\u0435 \u043E\u0442\u0432\u0435\u0442\u0438\u043B. \u0423\u0436\u0435 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u043D\u044B\u0439 answer \u043D\u0435 \u0437\u0430\u0442\u0438\u0440\u0430\u0439, \u043D\u043E\u0432\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0439 \u043D\u043E\u0432\u044B\u043C\u0438 \u043A\u043B\u044E\u0447\u0430\u043C\u0438.
\u0412 INDEX.md \u043C\u0435\u0442\u043A\u0430 ?2 \u0437\u043D\u0430\u0447\u0438\u0442 \xAB\u0436\u0434\u0451\u0442 \u0434\u0432\u0443\u0445 \u043E\u0442\u0432\u0435\u0442\u043E\u0432\xBB, \u0430 \xAB\u043E\u0442\u0432\u0435\u0442\u044B 3/3\xBB \u2014 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u043D\u0430 \u0432\u0441\u0451, \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0442\u044C.

"polls": {
  "dark_theme": { "question": "\u0414\u0435\u043B\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0442\u0451\u043C\u043D\u0443\u044E \u0442\u0435\u043C\u0443?", "type": "bool", "answer": null },
  "who_runs": {
    "question": "\u041A\u0442\u043E \u0431\u0443\u0434\u0435\u0442 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0442\u044C?",
    "type": "string",
    "answer": null,
    "options": ["\u0421\u0430\u043C", "\u0414\u0435\u043B\u0435\u0433\u0438\u0440\u0443\u044E", "\u041F\u043E\u043A\u0430 \u043D\u0435 \u0440\u0435\u0448\u0438\u043B"]
  }
}
`;

// src/main/project.ts
function samePath(a, b) {
  const left = resolve(a);
  const right = resolve(b);
  return process.platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
}
function stripBom(text) {
  return text.charCodeAt(0) === 65279 ? text.slice(1) : text;
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function defaultSettings(name) {
  const statuses = {};
  for (const id of DEFAULT_STATUS_ORDER) statuses[id] = { ...DEFAULT_STATUSES[id] };
  return {
    name,
    prefix: "DEV",
    nextNumber: 1,
    statuses
  };
}
function kindDescription(kind) {
  return DEFAULT_STATUSES[kind].description;
}
async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
async function atomicWrite(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  const json = JSON.stringify(data, null, 2) + "\n";
  await writeFile(tmp, json, "utf8");
  try {
    await rename(tmp, file);
  } catch {
    await unlink(file).catch(() => void 0);
    try {
      await rename(tmp, file);
    } catch {
      await writeFile(file, json, "utf8");
      await unlink(tmp).catch(() => void 0);
    }
  }
}
function pollsFromArray(arr) {
  const out2 = /* @__PURE__ */ Object.create(null);
  arr.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const src = item;
    const key = typeof src.id === "string" && src.id.trim() ? src.id : `q${index + 1}`;
    out2[key] = { ...src };
  });
  return out2;
}
function viewAnswer(type, answer) {
  if (answer == null) return null;
  if (type === "bool") {
    if (answer === true || answer === false) return answer;
    if (answer === "true" || answer === "yes" || answer === "\u0434\u0430") return true;
    if (answer === "false" || answer === "no" || answer === "\u043D\u0435\u0442") return false;
    return null;
  }
  if (typeof answer === "string") return answer;
  if (typeof answer === "number" && Number.isFinite(answer)) return String(answer);
  return null;
}
function viewOptions(raw) {
  if (!Array.isArray(raw)) return [];
  const out2 = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const value = item.trim();
    if (!value || out2.includes(value)) continue;
    out2.push(value.slice(0, 500));
    if (out2.length >= 12) break;
  }
  return out2;
}
function viewPolls(raw) {
  const source = Array.isArray(raw) ? pollsFromArray(raw) : raw;
  if (!source || typeof source !== "object") return {};
  const out2 = {};
  for (const [key, value] of Object.entries(source)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const poll = value;
    const type = poll.type === "bool" ? "bool" : "string";
    const view = {
      question: typeof poll.question === "string" && poll.question.trim() ? poll.question : key,
      type,
      answer: viewAnswer(type, poll.answer)
    };
    if (typeof poll.hint === "string" && poll.hint.trim()) view.hint = poll.hint;
    const options = viewOptions(poll.options);
    if (options.length > 0) view.options = options;
    out2[key] = view;
  }
  return out2;
}
function viewComplexity(raw) {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return void 0;
  return Math.min(10, Math.max(1, Math.round(raw)));
}
function viewTask(raw) {
  if (typeof raw.id !== "string" || !raw.id || typeof raw.status !== "string" || !raw.status) return null;
  const task = {
    id: raw.id,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F",
    description: typeof raw.description === "string" ? raw.description : "",
    status: raw.status,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : (/* @__PURE__ */ new Date(0)).toISOString(),
    polls: viewPolls(raw.polls),
    file: ""
  };
  if (typeof raw.updatedAt === "string") task.updatedAt = raw.updatedAt;
  const complexity = viewComplexity(raw.complexity);
  if (complexity !== void 0) task.complexity = complexity;
  if (typeof raw.complexityReason === "string" && raw.complexityReason.trim()) {
    task.complexityReason = raw.complexityReason.trim().slice(0, 500);
  }
  return task;
}
var TASKS = "tasks";
var ARCHIVE = "archive";
var LAYOUT_VERSION = 2;
function stemOf(fileName) {
  return fileName.replace(/\.json$/i, "");
}
function numberOf(id) {
  const match = /-(\d+)$/.exec(id);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}
function byNumber(a, b) {
  return numberOf(a) - numberOf(b) || a.localeCompare(b, void 0, { numeric: true });
}
async function readJsonObject(file) {
  const json = JSON.parse(stripBom(await readFile(file, "utf8")));
  if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("\u0432 \u043A\u043E\u0440\u043D\u0435 \u043D\u0443\u0436\u0435\u043D \u043E\u0431\u044A\u0435\u043A\u0442");
  return json;
}
async function writeTextIfChanged(file, text) {
  const current = await readFile(file, "utf8").catch(() => null);
  if (current === text) return;
  await writeFile(file, text, "utf8");
}
async function ensureProject(root2) {
  const dir = join(root2, ".aitrack");
  await mkdir(join(dir, TASKS), { recursive: true });
  await mkdir(join(dir, ARCHIVE), { recursive: true });
  const settings = join(dir, "settings.json");
  if (!await exists(settings)) await atomicWrite(settings, defaultSettings(basename(root2)));
  await writeTextIfChanged(join(dir, "AGENTS.md"), AGENTS_MD);
}
var ProjectStore = class {
  constructor(onState) {
    this.onState = onState;
  }
  root = null;
  stored = [];
  settings = {};
  settingsError = null;
  board = {};
  extraErrors = {};
  watchers = [];
  timer = null;
  queue = Promise.resolve();
  lastJson = "";
  lastMsg = { rev: 0, state: null };
  get message() {
    return this.lastMsg;
  }
  get rootPath() {
    return this.root;
  }
  open(root2) {
    return this.run(async () => {
      const resolved = resolve(root2);
      const info = await stat(resolved).catch(() => null);
      if (!info?.isDirectory()) throw new Error("\u041F\u0430\u043F\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430");
      await ensureProject(resolved);
      if (this.root && samePath(this.root, resolved)) {
        await this.reloadFromDisk();
        return this.view();
      }
      const prev = this.root;
      if (this.root) await this.closeInner({ silent: true });
      try {
        this.root = resolved;
        await this.reloadFromDisk();
        return this.view();
      } catch (error) {
        await this.closeInner({ silent: true });
        if (prev) {
          try {
            await ensureProject(prev);
            this.root = prev;
            await this.reloadFromDisk();
          } catch {
            await this.closeInner();
          }
        } else {
          await this.closeInner();
        }
        throw error;
      }
    });
  }
  close() {
    return this.run(async () => {
      await this.closeInner();
    });
  }
  createTask(status, title) {
    return this.run(async () => {
      this.assertOpen();
      if (!this.hasStatus(status)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      const clean = title.trim();
      if (!clean) throw new Error("\u041D\u0443\u0436\u043D\u043E \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435");
      const id = await this.allocateId();
      await atomicWrite(this.pathIn(this.placeFor(status), `${id}.json`), {
        id,
        title: clean.slice(0, 500),
        description: "",
        status,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        polls: {}
      });
      this.board[status] = [...this.columnIds(status), id];
      await this.writeBoard();
      await this.reloadFromDisk();
    });
  }
  updateTask(_status, id, patch) {
    return this.run(async () => {
      this.assertOpen();
      const task = this.taskOrThrow(id);
      await this.patchFields(task, (raw) => {
        let changed = false;
        if (typeof patch.title === "string") {
          const title = patch.title.trim().slice(0, 500);
          if (title && title !== raw.title) {
            raw.title = title;
            changed = true;
          }
        }
        if (typeof patch.description === "string" && patch.description !== raw.description) {
          raw.description = patch.description.slice(0, 2e4);
          changed = true;
        }
        return changed;
      });
      await this.reloadFromDisk();
    });
  }
  setPollAnswer(_status, id, key, answer) {
    return this.run(async () => {
      this.assertOpen();
      if (!key || key === "__proto__" || key === "constructor" || key === "prototype") throw new Error("\u041E\u043F\u0440\u043E\u0441 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
      const task = this.taskOrThrow(id);
      await this.patchFields(task, (raw) => {
        if (Array.isArray(raw.polls)) raw.polls = pollsFromArray(raw.polls);
        if (!raw.polls || typeof raw.polls !== "object") throw new Error("\u041E\u043F\u0440\u043E\u0441 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
        const polls = raw.polls;
        const poll = polls[key];
        if (!poll || typeof poll !== "object" || Array.isArray(poll)) throw new Error("\u041E\u043F\u0440\u043E\u0441 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
        const target = poll;
        const type = target.type === "bool" ? "bool" : "string";
        if (type === "bool") {
          if (answer !== true && answer !== false && answer !== null) throw new Error("\u041D\u0443\u0436\u0435\u043D \u043E\u0442\u0432\u0435\u0442 \u0434\u0430 \u0438\u043B\u0438 \u043D\u0435\u0442");
          target.answer = answer;
        } else if (answer === null || answer === "") {
          target.answer = null;
        } else if (typeof answer === "string") {
          target.answer = answer.slice(0, 1e4);
        } else {
          throw new Error("\u041D\u0443\u0436\u0435\u043D \u0442\u0435\u043A\u0441\u0442");
        }
        target.type = type;
        return true;
      });
      await this.reloadFromDisk();
    });
  }
  deleteTask(_status, id) {
    return this.run(async () => {
      this.assertOpen();
      const task = this.taskOrThrow(id);
      await unlink(this.locate(task));
      for (const status of Object.keys(this.board)) this.board[status] = this.board[status].filter((item) => item !== id);
      await this.writeBoard();
      await this.reloadFromDisk();
    });
  }
  moveTask(payload) {
    return this.run(async () => {
      this.assertOpen();
      if (!this.hasStatus(payload.from) || !this.hasStatus(payload.to)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      const moving = this.taskOrThrow(payload.id);
      if (moving.raw.status !== payload.from) throw new Error("\u0417\u0430\u0434\u0430\u0447\u0430 \u0443\u0436\u0435 \u0432 \u0434\u0440\u0443\u0433\u043E\u0439 \u043A\u043E\u043B\u043E\u043D\u043A\u0435");
      if (payload.from !== payload.to) {
        await this.patchFields(moving, (raw) => {
          if (raw.status === payload.to) return false;
          raw.status = payload.to;
          return true;
        });
      }
      for (const status of Object.keys(this.board)) {
        this.board[status] = this.board[status].filter((item) => item !== payload.id);
      }
      const target = this.columnIds(payload.to).filter((item) => item !== payload.id);
      let index = target.length;
      if (payload.beforeId && payload.beforeId !== payload.id) {
        const before = target.indexOf(payload.beforeId);
        if (before >= 0) index = before;
      }
      target.splice(index, 0, payload.id);
      this.board[payload.to] = target;
      await this.writeBoard();
      await this.reloadFromDisk();
    });
  }
  updateStatus(status, patch) {
    return this.run(async () => {
      this.assertOpen();
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      this.settings = await this.readSettingsFile();
      this.normalizeSettings();
      const current = this.statusMap()[status];
      if (patch.title !== void 0) {
        const clean = patch.title.trim().slice(0, 80);
        if (!clean) throw new Error("\u041D\u0443\u0436\u043D\u043E \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435");
        current.title = clean;
      }
      if (patch.kind !== void 0) {
        if (!isKind(patch.kind)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0442\u0438\u043F");
        current.kind = patch.kind;
      }
      if (patch.description !== void 0) current.description = patch.description.trim().slice(0, 500);
      await this.writeSettings();
      await this.reloadFromDisk();
    });
  }
  moveStatus(status, beforeId) {
    return this.run(async () => {
      this.assertOpen();
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      if (beforeId !== null && (!isStatus(beforeId) || !this.hasStatus(beforeId))) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      if (beforeId === status) return;
      this.settings = await this.readSettingsFile();
      this.normalizeSettings();
      const ids = this.statusIds().filter((id) => id !== status);
      let index = ids.length;
      if (beforeId) {
        const before = ids.indexOf(beforeId);
        if (before >= 0) index = before;
      }
      ids.splice(index, 0, status);
      const map = this.statusMap();
      ids.forEach((id, position) => {
        ;
        map[id].order = position;
      });
      await this.writeSettings();
      await this.reloadFromDisk();
    });
  }
  addStatus(draft) {
    return this.run(async () => {
      this.assertOpen();
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      const id = draft.id.trim().toLowerCase();
      if (!isStatus(id)) throw new Error("Id: \u043B\u0430\u0442\u0438\u043D\u0438\u0446\u0430 \u0441 \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0439 \u0431\u0443\u043A\u0432\u044B, \u0434\u0430\u043B\u044C\u0448\u0435 \u0446\u0438\u0444\u0440\u044B \u0438 _");
      if (id === TASKS || id === ARCHIVE) throw new Error("\u042D\u0442\u043E \u0438\u043C\u044F \u0437\u0430\u043D\u044F\u0442\u043E");
      this.settings = await this.readSettingsFile();
      this.normalizeSettings();
      if (this.hasStatus(id)) throw new Error("\u0422\u0430\u043A\u043E\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C");
      const title = draft.title.trim().slice(0, 80);
      if (!title) throw new Error("\u041D\u0443\u0436\u043D\u043E \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435");
      if (!isKind(draft.kind)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0442\u0438\u043F");
      const description = draft.description.trim().slice(0, 500) || kindDescription(draft.kind);
      this.statusMap()[id] = { title, kind: draft.kind, description, order: this.statusIds().length };
      await this.writeSettings();
      await this.reloadFromDisk();
    });
  }
  deleteStatus(status) {
    return this.run(async () => {
      this.assertOpen();
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      if (this.statusIds().length <= 1) throw new Error("\u041F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0443\u0434\u0430\u043B\u0438\u0442\u044C \u043D\u0435\u043B\u044C\u0437\u044F");
      if (this.ordered(status).length > 0) throw new Error("\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u043F\u0435\u0440\u0435\u043D\u0435\u0441\u0438\u0442\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0438\u0437 \u044D\u0442\u043E\u0433\u043E \u0441\u0442\u0430\u0442\u0443\u0441\u0430");
      this.settings = await this.readSettingsFile();
      this.normalizeSettings();
      const map = this.statusMap();
      delete map[status];
      this.statusIds().forEach((id, index) => {
        ;
        map[id].order = index;
      });
      delete this.board[status];
      await this.writeSettings();
      await this.writeBoard();
      await this.reloadFromDisk();
    });
  }
  run(fn) {
    const job = this.queue.then(fn, fn);
    this.queue = job.then(
      () => void 0,
      () => void 0
    );
    return job;
  }
  assertOpen() {
    if (!this.root) throw new Error("\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0442");
  }
  trackDir() {
    if (!this.root) throw new Error("\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0442");
    return join(this.root, ".aitrack");
  }
  dirOf(place) {
    return join(this.trackDir(), place);
  }
  pathIn(place, fileName) {
    return join(this.dirOf(place), fileName);
  }
  locate(task) {
    return this.pathIn(task.place, task.fileName);
  }
  placeFor(status) {
    const entry = this.statusMap()[status];
    const kind = entry && typeof entry === "object" ? entry.kind : void 0;
    return kind === "closed" ? ARCHIVE : TASKS;
  }
  taskOrThrow(id) {
    const task = this.stored.find((item) => item.raw.id === id || item.fileName === `${id}.json`);
    if (!task) throw new Error("\u0417\u0430\u0434\u0430\u0447\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430");
    if (task.error) throw new Error(`${task.fileName} \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B, \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0435\u0433\u043E \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442.`);
    return task;
  }
  prefix() {
    const value = this.settings.prefix;
    return typeof value === "string" && /^[A-Za-z][A-Za-z0-9]*$/.test(value) ? value : "DEV";
  }
  nextNumberValue() {
    const value = this.settings.nextNumber;
    return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 1;
  }
  statusOrderOf(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
    const order = value.order;
    return typeof order === "number" && Number.isInteger(order) ? order : 0;
  }
  statusMap() {
    const statuses = this.settings.statuses;
    if (!statuses || typeof statuses !== "object" || Array.isArray(statuses)) {
      const created = {};
      this.settings.statuses = created;
      return created;
    }
    return statuses;
  }
  statusIds() {
    return Object.entries(this.statusMap()).filter(([id]) => isStatus(id)).sort((a, b) => this.statusOrderOf(a[1]) - this.statusOrderOf(b[1])).map(([id]) => id);
  }
  hasStatus(status) {
    return this.statusIds().includes(status);
  }
  fallbackStatus() {
    return this.statusIds()[0] ?? "idea";
  }
  knownStatus(value) {
    return typeof value === "string" && this.hasStatus(value) ? value : this.fallbackStatus();
  }
  preset(id) {
    if (id === "idea" || id === "planing" || id === "inwork" || id === "closed") return DEFAULT_STATUSES[id];
    return void 0;
  }
  normalizeSettings() {
    const source = this.settings.statuses;
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      const statuses = {};
      for (const id of DEFAULT_STATUS_ORDER) statuses[id] = { ...DEFAULT_STATUSES[id] };
      this.settings.statuses = statuses;
      return true;
    }
    const entries = [];
    let changed = false;
    let nextFree = 0;
    for (const [id, value] of Object.entries(source)) {
      if (!isStatus(id)) {
        changed = true;
        continue;
      }
      const entry = value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
      const preset = this.preset(id);
      const title = typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : preset?.title ?? id;
      const kind = isKind(entry.kind) ? entry.kind : preset?.kind ?? (isKind(id) ? id : "idea");
      const description = typeof entry.description === "string" ? entry.description : preset?.description ?? kindDescription(kind);
      const hasOrder = typeof entry.order === "number" && Number.isInteger(entry.order) && entry.order >= 0;
      const order = hasOrder ? entry.order : nextFree;
      if (entry.title !== title || entry.kind !== kind || entry.description !== description || !hasOrder) changed = true;
      nextFree = Math.max(nextFree, order + 1);
      entries.push({ id, entry: { ...entry, title, kind, description, order }, order });
    }
    if (entries.length === 0) {
      for (const id of DEFAULT_STATUS_ORDER) entries.push({ id, entry: { ...DEFAULT_STATUSES[id] }, order: DEFAULT_STATUSES[id].order });
      changed = true;
    }
    entries.sort((a, b) => a.order - b.order);
    const next = {};
    entries.forEach((item, index) => {
      if (item.entry.order !== index) changed = true;
      next[item.id] = { ...item.entry, order: index };
    });
    if (JSON.stringify(source) !== JSON.stringify(next)) changed = true;
    this.settings.statuses = next;
    return changed;
  }
  adoptStatus(id) {
    if (!isStatus(id) || this.hasStatus(id) || id === TASKS || id === ARCHIVE) return false;
    const preset = this.preset(id);
    const kind = preset?.kind ?? (isKind(id) ? id : "idea");
    this.statusMap()[id] = {
      title: preset?.title ?? id,
      kind,
      description: preset?.description ?? kindDescription(kind),
      order: this.statusIds().length
    };
    return true;
  }
  /** Задачи колонки в порядке board.json; кого там нет — в конец по номеру. */
  ordered(status) {
    const tasks = this.stored.filter((task) => !task.error && task.raw.status === status);
    const listed = this.board[status] ?? [];
    const rank = new Map(listed.map((id, index) => [id, index]));
    return tasks.sort((a, b) => {
      const ra = rank.get(stemOf(a.fileName));
      const rb = rank.get(stemOf(b.fileName));
      if (ra !== void 0 && rb !== void 0) return ra - rb;
      if (ra !== void 0) return -1;
      if (rb !== void 0) return 1;
      return byNumber(stemOf(a.fileName), stemOf(b.fileName));
    });
  }
  columnIds(status) {
    return this.ordered(status).map((task) => stemOf(task.fileName));
  }
  async listJson(dir) {
    const names = await readdir(dir).catch(() => []);
    return names.filter((name) => name.toLowerCase().endsWith(".json"));
  }
  async allocateId() {
    const prefix = this.prefix();
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, "i");
    let max = this.nextNumberValue() - 1;
    const names = [...await this.listJson(this.dirOf(TASKS)), ...await this.listJson(this.dirOf(ARCHIVE))];
    for (const name of [...names, ...this.stored.map((task) => task.fileName)]) {
      const match = pattern.exec(name);
      if (match) max = Math.max(max, Number(match[1]));
    }
    const next = max + 1;
    this.settings.prefix = prefix;
    this.settings.nextNumber = next + 1;
    await this.writeSettings();
    return `${prefix}-${next}`;
  }
  async closeInner(opts) {
    for (const watcher of this.watchers) watcher.close();
    this.watchers = [];
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.root = null;
    this.stored = [];
    this.settings = {};
    this.settingsError = null;
    this.board = {};
    this.extraErrors = {};
    this.lastJson = "";
    if (!opts?.silent) {
      this.lastMsg = { rev: this.lastMsg.rev + 1, state: null };
      this.onState(this.lastMsg);
    }
  }
  bindWatch() {
    if (this.watchers.length > 0) return;
    for (const dir of [this.trackDir(), this.dirOf(TASKS), this.dirOf(ARCHIVE)]) {
      const watcher = watch(dir, (_event, filename) => {
        if (!this.root) return;
        if (filename) {
          const name = filename.toString();
          if (name.endsWith(".tmp")) return;
          if (!name.toLowerCase().endsWith(".json")) return;
        }
        this.armReload();
      });
      watcher.on("error", () => void 0);
      this.watchers.push(watcher);
    }
  }
  armReload() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run(() => this.reloadFromDisk()).catch((error) => {
        console.error(error);
      });
    }, 150);
  }
  async reloadFromDisk() {
    if (!this.root) return;
    this.extraErrors = {};
    await mkdir(this.dirOf(TASKS), { recursive: true });
    await mkdir(this.dirOf(ARCHIVE), { recursive: true });
    await this.readSettings();
    let dirty = false;
    if (!this.settingsError) dirty = this.normalizeSettings();
    await this.readBoard();
    if (!this.settingsError) {
      if (await this.migrateLegacyLists()) dirty = true;
      if (await this.migrateStatusFolders()) dirty = true;
    }
    await this.readTasks();
    if (!this.settingsError) {
      await this.normalizeTasks();
      if (dirty) await this.writeSettings();
      await this.syncNextNumber();
      await this.syncBoard();
    }
    await this.refreshAgents();
    await this.writeIndex();
    this.bindWatch();
    this.publish();
  }
  async refreshAgents() {
    await writeTextIfChanged(join(this.trackDir(), "AGENTS.md"), AGENTS_MD);
  }
  // ---------- board.json ----------
  async readBoard() {
    this.board = {};
    let raw;
    try {
      raw = await readJsonObject(join(this.trackDir(), "board.json"));
    } catch (error) {
      if (error.code !== "ENOENT") {
        this.extraErrors["board.json"] = "board.json \u043D\u0435 \u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F \u2014 \u043F\u043E\u0440\u044F\u0434\u043E\u043A \u043A\u0430\u0440\u0442\u043E\u0447\u0435\u043A \u0441\u043E\u0431\u0440\u0430\u043D \u0437\u0430\u043D\u043E\u0432\u043E.";
      }
      return;
    }
    const columns = raw.columns;
    if (!columns || typeof columns !== "object" || Array.isArray(columns)) return;
    for (const [status, ids] of Object.entries(columns)) {
      if (!isStatus(status) || !Array.isArray(ids)) continue;
      this.board[status] = ids.filter((id) => typeof id === "string");
    }
  }
  boardSnapshot() {
    const columns = {};
    for (const status of this.statusIds()) columns[status] = this.board[status] ?? [];
    return { version: LAYOUT_VERSION, columns };
  }
  async writeBoard() {
    const file = join(this.trackDir(), "board.json");
    const text = JSON.stringify(this.boardSnapshot(), null, 2) + "\n";
    const current = await readFile(file, "utf8").catch(() => null);
    if (current === text) return;
    await atomicWrite(file, this.boardSnapshot());
  }
  /** Приводит board.json к реальным задачам: убирает лишние id, дописывает новые. */
  async syncBoard() {
    const next = {};
    for (const status of this.statusIds()) next[status] = this.columnIds(status);
    this.board = next;
    await this.writeBoard();
  }
  // ---------- миграции ----------
  async collectTakenIds() {
    const taken = /* @__PURE__ */ new Set();
    const dirs = [this.dirOf(TASKS), this.dirOf(ARCHIVE)];
    const entries = await readdir(this.dirOf(TASKS), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) if (entry.isDirectory()) dirs.push(join(this.dirOf(TASKS), entry.name));
    for (const dir of dirs) {
      for (const name of await this.listJson(dir)) {
        taken.add(stemOf(name));
        try {
          const raw = await readJsonObject(join(dir, name));
          if (typeof raw.id === "string") taken.add(raw.id);
          if (typeof raw.legacyId === "string") taken.add(raw.legacyId);
        } catch {
        }
      }
    }
    return taken;
  }
  /** Самый старый формат: .aitrack/idea.json со списком tasks. */
  async migrateLegacyLists() {
    let found = false;
    for (const status of DEFAULT_STATUS_ORDER) {
      if (await exists(join(this.trackDir(), `${status}.json`))) found = true;
    }
    if (!found) return false;
    const taken = await this.collectTakenIds();
    let changed = false;
    for (const status of DEFAULT_STATUS_ORDER) {
      const file = join(this.trackDir(), `${status}.json`);
      let json;
      try {
        json = await readJsonObject(file);
      } catch (error) {
        if (error.code === "ENOENT") continue;
        this.extraErrors[`${status}.json`] = `${status}.json \u043D\u0435 \u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F. \u0424\u0430\u0439\u043B \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0430\u043D.`;
        continue;
      }
      if (!Array.isArray(json.tasks)) {
        this.extraErrors[`${status}.json`] = `${status}.json \u0431\u0435\u0437 \u0441\u043F\u0438\u0441\u043A\u0430 \u0437\u0430\u0434\u0430\u0447. \u0424\u0430\u0439\u043B \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0430\u043D.`;
        continue;
      }
      if (this.adoptStatus(status)) changed = true;
      const column = this.board[status] ?? [];
      for (const item of json.tasks) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const src = item;
        const oldId = typeof src.id === "string" ? src.id : "";
        if (oldId && taken.has(oldId) || typeof src.legacyId === "string" && taken.has(src.legacyId)) continue;
        const id = await this.allocateId();
        const body = {
          ...src,
          id,
          status,
          polls: Array.isArray(src.polls) ? pollsFromArray(src.polls) : src.polls && typeof src.polls === "object" ? src.polls : {}
        };
        delete body.order;
        if (oldId && oldId !== id) body.legacyId = oldId;
        if (typeof body.createdAt !== "string") body.createdAt = (/* @__PURE__ */ new Date()).toISOString();
        if (typeof body.title !== "string") body.title = "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F";
        if (typeof body.description !== "string") body.description = "";
        await atomicWrite(this.pathIn(this.placeFor(status), `${id}.json`), body);
        column.push(id);
        if (oldId) taken.add(oldId);
        taken.add(id);
      }
      this.board[status] = column;
      await unlink(file).catch(() => void 0);
    }
    await this.writeBoard();
    return changed;
  }
  /** Формат v1: tasks/<статус>/DEV-1.json с полем order. Переносит в tasks/ или archive/. */
  async migrateStatusFolders() {
    const entries = await readdir(this.dirOf(TASKS), { withFileTypes: true }).catch(() => []);
    const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    if (folders.length === 0) return false;
    let changed = false;
    const moved = [];
    for (const folder of folders) {
      const dir = join(this.dirOf(TASKS), folder);
      for (const name of await this.listJson(dir)) {
        const from = join(dir, name);
        let raw;
        try {
          raw = await readJsonObject(from);
        } catch (error) {
          const message = error instanceof Error ? error.message : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
          this.extraErrors[`${folder}/${name}`] = `tasks/${folder}/${name}: ${message}. \u041D\u0435 \u043F\u0435\u0440\u0435\u043D\u0435\u0441\u0451\u043D \u2014 \u0438\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.`;
          continue;
        }
        let status;
        if (typeof raw.status === "string" && this.hasStatus(raw.status)) status = raw.status;
        else if (this.hasStatus(folder)) status = folder;
        else if (this.adoptStatus(folder)) {
          status = folder;
          changed = true;
        } else status = this.fallbackStatus();
        const order = typeof raw.order === "number" && Number.isFinite(raw.order) ? raw.order : numberOf(stemOf(name));
        raw.status = status;
        delete raw.order;
        const dest = this.pathIn(this.placeFor(status), name);
        if (await exists(dest)) {
          const other = await readFile(dest, "utf8").catch(() => "");
          if (other.trim() !== JSON.stringify(raw, null, 2)) {
            this.extraErrors[`${folder}/${name}`] = `tasks/${folder}/${name}: ${name} \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0432 \u043D\u043E\u0432\u043E\u0439 \u043F\u0430\u043F\u043A\u0435. \u0421\u0442\u0430\u0440\u044B\u0439 \u0444\u0430\u0439\u043B \u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D, \u0441\u0440\u0430\u0432\u043D\u0438\u0442\u0435 \u0432\u0440\u0443\u0447\u043D\u0443\u044E.`;
            continue;
          }
        } else {
          await atomicWrite(dest, raw);
        }
        await unlink(from);
        moved.push({ id: stemOf(name), status, order });
      }
      await rmdir(dir).catch(() => void 0);
    }
    moved.sort((a, b) => a.order - b.order || byNumber(a.id, b.id));
    for (const item of moved) {
      const column = (this.board[item.status] ?? []).filter((id) => id !== item.id);
      column.push(item.id);
      this.board[item.status] = column;
    }
    if (moved.length > 0) await this.writeBoard();
    return changed;
  }
  // ---------- задачи ----------
  async readTasks() {
    const next = [];
    for (const place of [TASKS, ARCHIVE]) {
      for (const fileName of await this.listJson(this.dirOf(place))) {
        const path = this.pathIn(place, fileName);
        const info = await stat(path).catch(() => null);
        if (!info?.isFile()) continue;
        try {
          next.push({ place, fileName, raw: await readJsonObject(path), error: null });
        } catch (error) {
          const message = error instanceof Error ? error.message : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
          next.push({ place, fileName, raw: { id: stemOf(fileName) }, error: `${fileName}: ${message}` });
        }
      }
    }
    const seen = /* @__PURE__ */ new Map();
    for (const task of next) {
      const key = task.fileName.toLowerCase();
      const prev = seen.get(key);
      if (!prev) {
        seen.set(key, task);
        continue;
      }
      task.error = `${task.fileName} \u043B\u0435\u0436\u0438\u0442 \u0438 \u0432 tasks/, \u0438 \u0432 archive/. \u0423\u0434\u0430\u043B\u0438\u0442\u0435 \u043B\u0438\u0448\u043D\u0438\u0439.`;
    }
    this.stored = next;
  }
  async normalizeTasks() {
    for (const task of this.stored) {
      if (task.error) continue;
      const raw = task.raw;
      const stem = stemOf(task.fileName);
      let fix = false;
      if (raw.id !== stem) {
        raw.id = stem;
        fix = true;
      }
      const desired = this.knownStatus(raw.status);
      if (raw.status !== desired) {
        raw.status = desired;
        fix = true;
      }
      if (typeof raw.title !== "string") {
        raw.title = "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F";
        fix = true;
      }
      if (typeof raw.description !== "string") {
        raw.description = "";
        fix = true;
      }
      if (typeof raw.createdAt !== "string") {
        raw.createdAt = (/* @__PURE__ */ new Date()).toISOString();
        fix = true;
      }
      if (Array.isArray(raw.polls)) {
        raw.polls = pollsFromArray(raw.polls);
        fix = true;
      }
      const place = this.placeFor(desired);
      if (task.place !== place) fix = true;
      if (!fix) continue;
      try {
        await this.writeTask(task, raw, place);
      } catch (error) {
        task.error = error instanceof Error ? error.message : "\u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C";
      }
    }
  }
  async writeTask(task, raw, place) {
    await atomicWrite(this.pathIn(place, task.fileName), raw);
    if (task.place !== place) await unlink(this.locate(task)).catch(() => void 0);
    task.place = place;
    task.raw = raw;
  }
  async syncNextNumber() {
    const prefix = this.prefix();
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, "i");
    let max = 0;
    for (const task of this.stored) {
      const match = pattern.exec(task.fileName);
      if (match) max = Math.max(max, Number(match[1]));
    }
    const next = Math.max(this.nextNumberValue(), max + 1);
    if (this.settings.prefix === prefix && this.settings.nextNumber === next) return;
    this.settings.prefix = prefix;
    this.settings.nextNumber = next;
    await this.writeSettings();
  }
  async patchFields(task, mutate, touchUpdated = true) {
    const raw = await readJsonObject(this.locate(task));
    const changed = mutate(raw);
    if (!changed) return;
    if (touchUpdated) raw.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    raw.status = this.knownStatus(raw.status);
    await this.writeTask(task, raw, this.placeFor(raw.status));
  }
  // ---------- settings ----------
  async readSettingsFile() {
    try {
      return await readJsonObject(join(this.trackDir(), "settings.json"));
    } catch (error) {
      if (error.code === "ENOENT") throw error;
      const message = error instanceof Error ? error.message : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
      throw new Error(`settings.json: ${message}`);
    }
  }
  async readSettings() {
    const file = join(this.trackDir(), "settings.json");
    try {
      this.settings = await this.readSettingsFile();
      this.settingsError = null;
    } catch (error) {
      const code = error.code;
      if (code === "ENOENT") {
        this.settings = defaultSettings(basename(this.root));
        try {
          await atomicWrite(file, this.settings);
          this.settingsError = null;
        } catch (writeError) {
          this.settingsError = writeError instanceof Error ? writeError.message : "\u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C settings.json";
        }
        return;
      }
      this.settings = { name: basename(this.root) };
      this.settingsError = error instanceof Error ? error.message : "settings.json: \u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
    }
  }
  async writeSettings() {
    if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
    await atomicWrite(join(this.trackDir(), "settings.json"), this.settings);
  }
  projectName() {
    const name = this.settings.name;
    if (typeof name === "string" && name.trim()) return name.trim();
    return basename(this.root);
  }
  // ---------- INDEX.md ----------
  async writeIndex() {
    const lines = [
      `# ${this.projectName()} \u2014 \u0438\u043D\u0434\u0435\u043A\u0441 \u0437\u0430\u0434\u0430\u0447`,
      "",
      "\u0424\u0430\u0439\u043B \u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0435\u0442 AiTrack \u043F\u0440\u0438 \u043A\u0430\u0436\u0434\u043E\u043C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0438. \u041D\u0435 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0439 \u0435\u0433\u043E \u2014 \u043C\u0435\u043D\u044F\u0439 \u0444\u0430\u0439\u043B\u044B \u0437\u0430\u0434\u0430\u0447.",
      "\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438: tasks/<id>.json. \u0417\u0430\u043A\u0440\u044B\u0442\u044B\u0435: archive/<id>.json, \u0437\u0434\u0435\u0441\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0445 \u0447\u0438\u0441\u043B\u043E.",
      "\u041C\u0435\u0442\u043A\u0438: `5lev` \u2014 \u0441\u043B\u043E\u0436\u043D\u043E\u0441\u0442\u044C, `?2` \u2014 \u0436\u0434\u0451\u0442 \u043E\u0442\u0432\u0435\u0442\u043E\u0432 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430, `\u043E\u0442\u0432\u0435\u0442\u044B 3/3` \u2014 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u043D\u0430 \u0432\u0441\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B.",
      ""
    ];
    for (const status of this.statusIds()) {
      const entry = this.statusMap()[status];
      const title = typeof entry.title === "string" ? entry.title : status;
      const kind = typeof entry.kind === "string" ? entry.kind : "idea";
      const tasks = this.ordered(status);
      lines.push(`## ${title} \u2014 ${status}, kind: ${kind} (${tasks.length})`);
      if (kind === "closed") {
        lines.push(tasks.length > 0 ? `\u041B\u0435\u0436\u0430\u0442 \u0432 archive/. \u041E\u0442\u043A\u0440\u044B\u0432\u0430\u0439 \u043F\u043E id, \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u043B.` : "\u2014");
        lines.push("");
        continue;
      }
      if (tasks.length === 0) lines.push("\u2014");
      for (const task of tasks) {
        const view = viewTask(task.raw);
        if (!view) continue;
        const marks = [];
        if (view.complexity != null) marks.push(`${view.complexity}lev`);
        const polls = Object.values(view.polls);
        const open = polls.filter((poll) => poll.answer == null || poll.answer === "").length;
        if (open > 0) marks.push(`?${open}`);
        else if (polls.length > 0) marks.push(`\u043E\u0442\u0432\u0435\u0442\u044B ${polls.length}/${polls.length}`);
        const name = view.title.replace(/\s+/g, " ").trim().slice(0, 140);
        lines.push(`- ${view.id}${marks.length ? ` [${marks.join(", ")}]` : ""} ${name}`);
      }
      lines.push("");
    }
    const broken = this.stored.filter((task) => task.error);
    if (broken.length > 0) {
      lines.push("## \u0411\u0438\u0442\u044B\u0435 \u0444\u0430\u0439\u043B\u044B");
      for (const task of broken) lines.push(`- ${task.place}/${task.fileName}`);
      lines.push("");
    }
    await writeTextIfChanged(join(this.trackDir(), "INDEX.md"), lines.join("\n"));
  }
  view() {
    if (!this.root) throw new Error("\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0442");
    const columns = {};
    const statuses = {};
    const fileErrors = { ...this.extraErrors };
    for (const status of this.statusIds()) {
      const entry = this.statusMap()[status];
      const kind = isKind(entry.kind) ? entry.kind : "idea";
      statuses[status] = {
        title: typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : status,
        kind,
        description: typeof entry.description === "string" ? entry.description : "",
        order: this.statusOrderOf(entry)
      };
      columns[status] = this.ordered(status).map((task) => {
        const view = viewTask(task.raw);
        if (view) view.file = `.aitrack/${task.place}/${task.fileName}`;
        return view;
      }).filter((task) => task !== null);
    }
    for (const task of this.stored) {
      if (task.error) fileErrors[task.fileName] = task.error;
    }
    if (this.settingsError) fileErrors.settings = this.settingsError;
    return {
      path: this.root,
      name: this.projectName(),
      statuses,
      columns,
      fileErrors
    };
  }
  publish() {
    const state2 = this.view();
    const json = JSON.stringify(state2);
    if (json === this.lastJson) return;
    this.lastJson = json;
    this.lastMsg = { rev: this.lastMsg.rev + 1, state: state2 };
    this.onState(this.lastMsg);
  }
};

// migrate.ts
var root = process.argv[2];
var store = new ProjectStore(() => void 0);
var state = await store.open(root);
var out = {};
for (const [status, tasks] of Object.entries(state.columns)) out[status] = tasks.map((t) => `${t.id} -> ${t.file}`);
console.log(JSON.stringify({ errors: state.fileErrors, columns: out }, null, 2));
await store.close();
