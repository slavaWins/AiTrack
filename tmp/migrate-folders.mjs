// tmp/migrate-folders.ts
import { readdir as readdir2 } from "node:fs/promises";
import { join as join2 } from "node:path";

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
    description: "\u041D\u043E\u0432\u0430\u044F \u043C\u044B\u0441\u043B\u044C. \u041D\u0435 \u0440\u0435\u0430\u043B\u0438\u0437\u043E\u0432\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u0440\u0430\u0441\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043F\u043B\u0430\u043D. \u041E\u0434\u0438\u043D \u0432\u043E\u043F\u0440\u043E\u0441 \u043C\u043E\u0436\u043D\u043E \u0437\u0430\u0434\u0430\u0442\u044C, \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0435\u0433\u043E \u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u043E \u0447\u0451\u043C \u0440\u0435\u0447\u044C."
  },
  planing: {
    title: "\u041F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435",
    kind: "planing",
    description: "\u041D\u0435 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0421\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0438 \u0437\u0430\u0434\u0430\u0442\u044C \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0432 polls, \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043E\u0442\u0432\u0435\u0442\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u0440\u0435\u0448\u0438\u0442\u044C."
  },
  inwork: {
    title: "\u0412 \u0440\u0430\u0431\u043E\u0442\u0435",
    kind: "inwork",
    description: "\u0414\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u0437\u0430\u0434\u0430\u0432\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0438\u0445 \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0435\u043B\u044C\u0437\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C."
  },
  closed: {
    title: "\u0417\u0430\u043A\u0440\u044B\u0442\u043E",
    kind: "closed",
    description: "\u0413\u043E\u0442\u043E\u0432\u043E. \u041D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u043C\u0435\u043D\u044F\u0442\u044C, \u043F\u043E\u043A\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0441\u0430\u043C \u043D\u0435 \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u0442."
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

\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u0441\u043E\u0437\u0434\u0430\u043D \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0434\u043E\u0441\u043A\u043E\u0439. \u0415\u0441\u043B\u0438 \u043E\u043D \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0438 \u0432 \u043D\u0451\u043C \u043D\u0435\u0442 \u0441\u0442\u0430\u0440\u043E\u0433\u043E \u0444\u043E\u0440\u043C\u0430\u0442\u0430 \u043A\u043E\u043B\u043E\u043D\u043E\u043A, \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0435\u0433\u043E \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u044B\u0432\u0430\u0435\u0442.

\u041A\u0430\u0436\u0434\u0430\u044F \u0437\u0430\u0434\u0430\u0447\u0430 \u2014 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0439 JSON \u0432 \u043F\u0430\u043F\u043A\u0435 \u0441\u0432\u043E\u0435\u0433\u043E \u0441\u0442\u0430\u0442\u0443\u0441\u0430. \u041B\u044E\u0434\u0438 \u0434\u0432\u0438\u0433\u0430\u044E\u0442 \u0437\u0430\u0434\u0430\u0447\u0438 \u043C\u0435\u0436\u0434\u0443 \u0441\u0442\u0430\u0442\u0443\u0441\u0430\u043C\u0438. \u0418\u0418 \u0443\u0442\u043E\u0447\u043D\u044F\u0435\u0442 \u0437\u0430\u0434\u0430\u0447\u0443 \u043E\u043F\u0440\u043E\u0441\u0430\u043C\u0438 \u0438 \u0447\u0438\u0442\u0430\u0435\u0442 \u043E\u0442\u0432\u0435\u0442\u044B \u043E\u0442\u0441\u044E\u0434\u0430. \u041D\u0435 \u0447\u0438\u0442\u0430\u0439 \u0432\u0441\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043F\u043E\u0434\u0440\u044F\u0434: \u043E\u0442\u043A\u0440\u043E\u0439 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0438\u043B\u0438 \u0438\u0449\u0438 \u043F\u043E \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044E.

## \u0422\u0438\u043F\u044B \u0441\u0442\u0430\u0442\u0443\u0441\u043E\u0432

\u041A\u043E\u043B\u043E\u043D\u043A\u0438 \u043B\u0435\u0436\u0430\u0442 \u0432 settings.json, \u043F\u043E\u043B\u0435 statuses. \u0423 \u043A\u0430\u0436\u0434\u043E\u0439 \u0435\u0441\u0442\u044C id (\u0438\u043C\u044F \u043F\u0430\u043F\u043A\u0438), title, kind \u0438 description. id \u2014 \u044D\u0442\u043E \u043F\u0430\u043F\u043A\u0430 \u0438 \u043F\u043E\u043B\u0435 status \u0432 \u0437\u0430\u0434\u0430\u0447\u0435. kind \u2014 \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u0442\u0438\u043F, \u043E\u043D \u0433\u043E\u0432\u043E\u0440\u0438\u0442, \u0447\u0442\u043E \u0441 \u0437\u0430\u0434\u0430\u0447\u0435\u0439 \u0434\u0435\u043B\u0430\u0442\u044C. description \u2014 \u043F\u043E\u044F\u0441\u043D\u0435\u043D\u0438\u0435 \u0438\u043C\u0435\u043D\u043D\u043E \u044D\u0442\u043E\u0439 \u043A\u043E\u043B\u043E\u043D\u043A\u0438. \u041D\u0435 \u043F\u0440\u0438\u0434\u0443\u043C\u044B\u0432\u0430\u0439 \u0441\u0442\u0430\u0442\u0443\u0441\u044B, \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u043D\u0435\u0442 \u0432 settings.json.

- idea \u2014 \u043D\u043E\u0432\u0430\u044F \u043C\u044B\u0441\u043B\u044C. \u041D\u0435 \u0440\u0435\u0430\u043B\u0438\u0437\u043E\u0432\u044B\u0432\u0430\u0442\u044C \u0438 \u043D\u0435 \u0440\u0430\u0441\u043F\u0438\u0441\u044B\u0432\u0430\u0442\u044C \u043F\u043B\u0430\u043D. \u041E\u0434\u0438\u043D \u0432\u043E\u043F\u0440\u043E\u0441 \u043C\u043E\u0436\u043D\u043E \u0437\u0430\u0434\u0430\u0442\u044C, \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0435\u0433\u043E \u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u043E \u0447\u0451\u043C \u0440\u0435\u0447\u044C.
- planing \u2014 \u043D\u0435 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0421\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0438 \u0437\u0430\u0434\u0430\u0442\u044C \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0432 polls, \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043E\u0442\u0432\u0435\u0442\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430 \u043D\u0435\u043B\u044C\u0437\u044F \u0440\u0435\u0448\u0438\u0442\u044C.
- inwork \u2014 \u0434\u0435\u043B\u0430\u0442\u044C \u0437\u0430\u0434\u0430\u0447\u0443. \u0412\u043E\u043F\u0440\u043E\u0441\u044B \u0437\u0430\u0434\u0430\u0432\u0430\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0435\u0441\u043B\u0438 \u0431\u0435\u0437 \u043D\u0438\u0445 \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0435\u043B\u044C\u0437\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C.
- closed \u2014 \u0433\u043E\u0442\u043E\u0432\u043E. \u041F\u0430\u043F\u043A\u0438 \u0441 \u044D\u0442\u0438\u043C \u0442\u0438\u043F\u043E\u043C \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0442\u044C \u0438 \u0444\u0430\u0439\u043B\u044B \u043D\u0435 \u043C\u0435\u043D\u044F\u0442\u044C, \u043F\u043E\u043A\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0441\u0430\u043C \u043D\u0435 \u043F\u043E\u043F\u0440\u043E\u0441\u0438\u0442.

## \u0424\u0430\u0439\u043B\u044B

- tasks/idea/DEV-1.json \u2014 \u043F\u0440\u0438\u043C\u0435\u0440: \u0437\u0430\u0434\u0430\u0447\u0430 \u0432 \u043F\u0430\u043F\u043A\u0435 \u0441\u0442\u0430\u0442\u0443\u0441\u0430 idea
- tasks/planing/DEV-2.json \u2014 \u043F\u0440\u0438\u043C\u0435\u0440: \u0437\u0430\u0434\u0430\u0447\u0430 \u0432 \u043F\u0430\u043F\u043A\u0435 \u0441\u0442\u0430\u0442\u0443\u0441\u0430 planing
- settings.json \u2014 \u0438\u043C\u044F \u043F\u0440\u043E\u0435\u043A\u0442\u0430, \u043A\u043E\u043B\u043E\u043D\u043A\u0438 (title, kind, description) \u0438 \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u043D\u043E\u043C\u0435\u0440. \u042D\u0442\u043E \u043D\u0435 \u0437\u0430\u0434\u0430\u0447\u0438
- AGENTS.md \u2014 \u044D\u0442\u0438 \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u0438

\u0418\u043C\u044F \u0444\u0430\u0439\u043B\u0430 \u0438 \u043F\u043E\u043B\u0435 id \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u044E\u0442: DEV-1.json \u0438 "id": "DEV-1". \u041D\u043E\u043C\u0435\u0440 \u0431\u0435\u0440\u0451\u0442\u0441\u044F \u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u044B\u0439. \u0424\u0430\u0439\u043B \u043B\u0435\u0436\u0438\u0442 \u0432 \u043F\u0430\u043F\u043A\u0435 \u0441\u0432\u043E\u0435\u0433\u043E \u0441\u0442\u0430\u0442\u0443\u0441\u0430, \u043F\u043E\u043B\u0435 status \u0441 \u044D\u0442\u043E\u0439 \u043F\u0430\u043F\u043A\u043E\u0439 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442.

## \u0424\u043E\u0440\u043C\u0430\u0442 \u0437\u0430\u0434\u0430\u0447\u0438

{
  "id": "DEV-1",
  "title": "\u041A\u043E\u0440\u043E\u0442\u043A\u043E\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435",
  "description": "\u0427\u0442\u043E \u0443\u0436\u0435 \u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E. \u041C\u043E\u0436\u043D\u043E \u043F\u0443\u0441\u0442\u0443\u044E \u0441\u0442\u0440\u043E\u043A\u0443.",
  "status": "planing",
  "order": 0,
  "createdAt": "2026-12-10T00:00:00.000Z",
  "polls": {}
}

order \u2014 \u043F\u043E\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0432 \u043A\u043E\u043B\u043E\u043D\u043A\u0435, \u043C\u0435\u043D\u044C\u0448\u0435 \u0437\u043D\u0430\u0447\u0438\u0442 \u0432\u044B\u0448\u0435. \u0427\u0443\u0436\u0438\u0435 \u043F\u043E\u043B\u044F \u043D\u0435 \u0443\u0434\u0430\u043B\u044F\u0439. \u041F\u0438\u0448\u0438 \u0432\u0430\u043B\u0438\u0434\u043D\u044B\u0439 JSON, UTF-8. \u041C\u0435\u043D\u044F\u0439 \u0442\u043E\u043B\u044C\u043A\u043E \u0444\u0430\u0439\u043B \u044D\u0442\u043E\u0439 \u0437\u0430\u0434\u0430\u0447\u0438.

## \u041E\u043F\u0440\u043E\u0441\u044B polls

\u041A\u043E\u0433\u0434\u0430 \u043D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u0440\u0435\u0448\u0435\u043D\u0438\u044F, \u043D\u0435 \u0432\u044B\u0434\u0443\u043C\u044B\u0432\u0430\u0439 \u043E\u0442\u0432\u0435\u0442 \u0437\u0430 \u0447\u0435\u043B\u043E\u0432\u0435\u043A\u0430. \u0414\u043E\u043F\u0438\u0448\u0438 \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0432 polls \u044D\u0442\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430 \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438 \u0435\u0433\u043E. \u0414\u043E\u0441\u043A\u0430 \u0441\u0430\u043C\u0430 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0441\u044F. \u0427\u0435\u043B\u043E\u0432\u0435\u043A \u043E\u0442\u0432\u0435\u0442\u0438\u0442, \u043E\u0442\u0432\u0435\u0442 \u043E\u043A\u0430\u0436\u0435\u0442\u0441\u044F \u0432 answer.

polls \u2014 \u043E\u0431\u044A\u0435\u043A\u0442. \u041A\u043B\u044E\u0447 \u2014 \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 id \u043B\u0430\u0442\u0438\u043D\u0438\u0446\u0435\u0439.

- type "bool" \u2014 \u0434\u0430 \u0438\u043B\u0438 \u043D\u0435\u0442. answer: true, false \u0438\u043B\u0438 null.
- type "string" \u2014 \u0447\u0438\u0441\u043B\u043E \u0438\u043B\u0438 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442. answer: \u0441\u0442\u0440\u043E\u043A\u0430 \u0438\u043B\u0438 null.

null \u0437\u043D\u0430\u0447\u0438\u0442, \u0447\u0442\u043E \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0435\u0449\u0451 \u043D\u0435 \u043E\u0442\u0432\u0435\u0442\u0438\u043B. \u041D\u0435 \u043F\u043E\u0434\u0441\u0442\u0430\u0432\u043B\u044F\u0439 \u043E\u0442\u0432\u0435\u0442 \u0441\u0430\u043C.

\u041F\u0440\u0438\u043C\u0435\u0440:

"polls": {
  "dark_theme": {
    "question": "\u0412\u044B \u0445\u043E\u0442\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u044D\u0442\u043E \u0431\u044B\u043B\u043E \u0432 \u0442\u0451\u043C\u043D\u043E\u0439 \u0442\u0435\u043C\u0435?",
    "type": "bool",
    "answer": null
  },
  "who_runs": {
    "question": "\u0417\u0430\u043F\u0443\u0441\u043A\u0430\u0442\u044C \u0431\u0443\u0434\u0435\u0442\u0435 \u0441\u0430\u043C\u0438?",
    "type": "string",
    "answer": null
  }
}

\u0423\u0436\u0435 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u043D\u044B\u0439 answer \u043D\u0435 \u0437\u0430\u0442\u0438\u0440\u0430\u0439. \u041D\u043E\u0432\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u0434\u043E\u0431\u0430\u0432\u043B\u044F\u0439 \u043D\u043E\u0432\u044B\u043C\u0438 \u043A\u043B\u044E\u0447\u0430\u043C\u0438. \u041F\u043E\u043B\u0435 hint \u2014 \u043D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0430, \u0441\u0442\u0440\u043E\u043A\u0430.

\u041F\u0435\u0440\u0435\u0434 \u0437\u0430\u043F\u0438\u0441\u044C\u044E \u043F\u0435\u0440\u0435\u0447\u0438\u0442\u0430\u0439 \u0444\u0430\u0439\u043B. \u0415\u0441\u043B\u0438 \u0447\u0435\u043B\u043E\u0432\u0435\u043A \u0443\u0441\u043F\u0435\u043B \u043E\u0442\u0432\u0435\u0442\u0438\u0442\u044C \u0438\u043B\u0438 \u043F\u043E\u043C\u0435\u043D\u044F\u0442\u044C \u0442\u0435\u043A\u0441\u0442, \u043E\u0441\u0442\u0430\u0432\u044C \u0435\u0433\u043E \u043F\u043E\u043B\u044F \u0438 \u0434\u043E\u0431\u0430\u0432\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0432\u043E\u0438 \u0432\u043E\u043F\u0440\u043E\u0441\u044B.

## \u041A\u0430\u043A \u0441\u043C\u0435\u043D\u0438\u0442\u044C \u0441\u0442\u0430\u0442\u0443\u0441

\u041F\u0435\u0440\u0435\u043D\u0435\u0441\u0438 \u0444\u0430\u0439\u043B \u0432 \u043F\u0430\u043F\u043A\u0443 \u043D\u043E\u0432\u043E\u0433\u043E \u0441\u0442\u0430\u0442\u0443\u0441\u0430 \u0438 \u043E\u0431\u043D\u043E\u0432\u0438 \u043F\u043E\u043B\u0435 status. \u041A\u043E\u043F\u0438\u044E \u0432 \u0441\u0442\u0430\u0440\u043E\u0439 \u043F\u0430\u043F\u043A\u0435 \u043D\u0435 \u043E\u0441\u0442\u0430\u0432\u043B\u044F\u0439. \u041D\u043E\u0432\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u0432 settings.json.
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
  const out = /* @__PURE__ */ Object.create(null);
  arr.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const src = item;
    const key = typeof src.id === "string" && src.id.trim() ? src.id : `q${index + 1}`;
    out[key] = { ...src };
  });
  return out;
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
function viewPolls(raw) {
  const source = Array.isArray(raw) ? pollsFromArray(raw) : raw;
  if (!source || typeof source !== "object") return {};
  const out = {};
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
    out[key] = view;
  }
  return out;
}
function viewTask(raw) {
  if (typeof raw.id !== "string" || !raw.id || typeof raw.status !== "string" || !raw.status) return null;
  const task = {
    id: raw.id,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F",
    description: typeof raw.description === "string" ? raw.description : "",
    status: raw.status,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : (/* @__PURE__ */ new Date(0)).toISOString(),
    polls: viewPolls(raw.polls)
  };
  if (typeof raw.updatedAt === "string") task.updatedAt = raw.updatedAt;
  return task;
}
async function ensureProject(root2) {
  const dir = join(root2, ".aitrack");
  await mkdir(join(dir, "tasks"), { recursive: true });
  const settings = join(dir, "settings.json");
  if (!await exists(settings)) {
    await atomicWrite(settings, defaultSettings(basename(root2)));
    for (const status of DEFAULT_STATUS_ORDER) await mkdir(join(dir, "tasks", status), { recursive: true });
  }
  const agents = join(dir, "AGENTS.md");
  if (!await exists(agents)) await writeFile(agents, AGENTS_MD, "utf8");
}
var ProjectStore = class {
  constructor(onState) {
    this.onState = onState;
  }
  root = null;
  stored = [];
  settings = {};
  settingsError = null;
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
        this.bindWatch();
        return this.view();
      } catch (error) {
        await this.closeInner({ silent: true });
        if (prev) {
          try {
            await ensureProject(prev);
            this.root = prev;
            await this.reloadFromDisk();
            this.bindWatch();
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
      const order = this.ordered(status).reduce((max, task) => Math.max(max, this.orderOf(task)), -1) + 1;
      await atomicWrite(this.taskPath(status, `${id}.json`), {
        id,
        title: clean.slice(0, 500),
        description: "",
        status,
        order,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        polls: {}
      });
      await this.reloadFromDisk();
    });
  }
  updateTask(status, id, patch) {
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
  setPollAnswer(status, id, key, answer) {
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
  deleteTask(status, id) {
    return this.run(async () => {
      this.assertOpen();
      const task = this.taskOrThrow(id);
      await unlink(this.locate(task));
      await this.reloadFromDisk();
    });
  }
  moveTask(payload) {
    return this.run(async () => {
      this.assertOpen();
      if (!this.hasStatus(payload.from) || !this.hasStatus(payload.to)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      const moving = this.taskOrThrow(payload.id);
      if (moving.raw.status !== payload.from) throw new Error("\u0417\u0430\u0434\u0430\u0447\u0430 \u0443\u0436\u0435 \u0432 \u0434\u0440\u0443\u0433\u043E\u0439 \u043A\u043E\u043B\u043E\u043D\u043A\u0435");
      const target = this.ordered(payload.to).filter((task) => task.fileName !== moving.fileName);
      let index = target.length;
      if (payload.beforeId && payload.beforeId !== payload.id) {
        const before = target.findIndex((task) => task.raw.id === payload.beforeId);
        if (before >= 0) index = before;
      }
      target.splice(index, 0, moving);
      for (let i = 0; i < target.length; i++) {
        const task = target[i];
        const fields = {};
        if (task.raw.status !== payload.to) fields.status = payload.to;
        if (task.raw.order !== i) fields.order = i;
        if (Object.keys(fields).length === 0) continue;
        await this.patchFields(task, (raw) => {
          let changed = false;
          for (const [key, value] of Object.entries(fields)) {
            if (raw[key] !== value) {
              raw[key] = value;
              changed = true;
            }
          }
          return changed;
        }, fields.status !== void 0);
      }
      await this.reloadFromDisk();
    });
  }
  updateStatus(status, patch) {
    return this.run(async () => {
      this.assertOpen();
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441");
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      const fresh = await this.readSettingsFile();
      this.settings = fresh;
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
      this.publish();
    });
  }
  addStatus(draft) {
    return this.run(async () => {
      this.assertOpen();
      if (this.settingsError) throw new Error("settings.json \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D. \u0418\u0441\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B.");
      const id = draft.id.trim().toLowerCase();
      if (!isStatus(id)) throw new Error("Id: \u043B\u0430\u0442\u0438\u043D\u0438\u0446\u0430 \u0441 \u043C\u0430\u043B\u0435\u043D\u044C\u043A\u043E\u0439 \u0431\u0443\u043A\u0432\u044B, \u0434\u0430\u043B\u044C\u0448\u0435 \u0446\u0438\u0444\u0440\u044B \u0438 _");
      const fresh = await this.readSettingsFile();
      this.settings = fresh;
      this.normalizeSettings();
      if (this.hasStatus(id)) throw new Error("\u0422\u0430\u043A\u043E\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C");
      const title = draft.title.trim().slice(0, 80);
      if (!title) throw new Error("\u041D\u0443\u0436\u043D\u043E \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435");
      if (!isKind(draft.kind)) throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0442\u0438\u043F");
      const description = draft.description.trim().slice(0, 500) || kindDescription(draft.kind);
      this.statusMap()[id] = { title, kind: draft.kind, description };
      await mkdir(join(this.tasksDir(), id), { recursive: true });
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
      const dir = join(this.tasksDir(), status);
      const left = await readdir(dir).catch(() => []);
      if (left.some((name) => name !== "." && name !== "..")) throw new Error("\u0412 \u043F\u0430\u043F\u043A\u0435 \u0441\u0442\u0430\u0442\u0443\u0441\u0430 \u0435\u0449\u0451 \u0435\u0441\u0442\u044C \u0444\u0430\u0439\u043B\u044B");
      const fresh = await this.readSettingsFile();
      this.settings = fresh;
      this.normalizeSettings();
      delete this.statusMap()[status];
      await this.writeSettings();
      await rmdir(dir).catch(() => void 0);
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
  tasksDir() {
    return join(this.trackDir(), "tasks");
  }
  taskPath(folder, fileName) {
    return folder ? join(this.tasksDir(), folder, fileName) : join(this.tasksDir(), fileName);
  }
  locate(task) {
    return this.taskPath(task.folder, task.fileName);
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
  orderOf(task) {
    return typeof task.raw.order === "number" && Number.isFinite(task.raw.order) ? task.raw.order : 0;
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
    return Object.keys(this.statusMap()).filter((id) => isStatus(id));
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
    const next = {};
    let changed = false;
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
      if (entry.title !== title || entry.kind !== kind || entry.description !== description) changed = true;
      next[id] = { ...entry, title, kind, description };
    }
    if (Object.keys(next).length === 0) {
      for (const id of DEFAULT_STATUS_ORDER) next[id] = { ...DEFAULT_STATUSES[id] };
      changed = true;
    }
    if (JSON.stringify(source) !== JSON.stringify(next)) changed = true;
    this.settings.statuses = next;
    return changed;
  }
  async taskFolders() {
    const ids = new Set(this.statusIds());
    const names = await readdir(this.tasksDir(), { withFileTypes: true }).catch(() => []);
    for (const entry of names) {
      if (entry.isDirectory() && isStatus(entry.name)) ids.add(entry.name);
    }
    return [...ids];
  }
  async adoptFolders() {
    let changed = false;
    const seen = /* @__PURE__ */ new Set();
    for (const task of this.stored) {
      if (!task.folder || !isStatus(task.folder) || seen.has(task.folder) || this.hasStatus(task.folder)) continue;
      seen.add(task.folder);
      const preset = this.preset(task.folder);
      const kind = preset?.kind ?? (isKind(task.folder) ? task.folder : "idea");
      this.statusMap()[task.folder] = {
        title: preset?.title ?? task.folder,
        kind,
        description: preset?.description ?? kindDescription(kind)
      };
      changed = true;
    }
    return changed;
  }
  ordered(status) {
    return this.stored.filter((task) => !task.error && task.raw.status === status).sort((a, b) => this.orderOf(a) - this.orderOf(b) || a.fileName.localeCompare(b.fileName, void 0, { numeric: true }));
  }
  async listTaskFiles() {
    const names = [];
    const root2 = await readdir(this.tasksDir()).catch(() => []);
    names.push(...root2);
    for (const status of await this.taskFolders()) {
      const nested = await readdir(join(this.tasksDir(), status)).catch(() => []);
      names.push(...nested);
    }
    return names;
  }
  async allocateId() {
    const prefix = this.prefix();
    const names = await this.listTaskFiles();
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, "i");
    let max = this.nextNumberValue() - 1;
    for (const name of names) {
      const match = pattern.exec(name);
      if (match) max = Math.max(max, Number(match[1]));
    }
    for (const task of this.stored) {
      const match = pattern.exec(task.fileName);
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
    this.extraErrors = {};
    this.lastJson = "";
    if (!opts?.silent) {
      this.lastMsg = { rev: this.lastMsg.rev + 1, state: null };
      this.onState(this.lastMsg);
    }
  }
  bindWatch() {
    for (const watcher of this.watchers) watcher.close();
    this.watchers = [];
    const watched = [this.trackDir(), this.tasksDir(), ...this.statusIds().map((status) => join(this.tasksDir(), status))];
    for (const dir of watched) {
      const watcher = watch(dir, (_event, filename) => {
        if (!this.root) return;
        if (filename) {
          const name = filename.toString();
          if (name.endsWith(".tmp")) return;
          if (!name.endsWith(".json") && name !== "settings.json") return;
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
    await mkdir(this.tasksDir(), { recursive: true });
    await this.readSettings();
    let dirty = false;
    if (!this.settingsError) dirty = this.normalizeSettings();
    for (const status of this.statusIds()) await mkdir(join(this.tasksDir(), status), { recursive: true });
    await this.migrateLegacy();
    await this.shelveFlatTasks();
    await this.readTasks();
    if (!this.settingsError && await this.adoptFolders()) dirty = true;
    for (const status of this.statusIds()) await mkdir(join(this.tasksDir(), status), { recursive: true });
    await this.normalizeTasks();
    await this.syncNextNumber();
    if (dirty && !this.settingsError) await this.writeSettings();
    await this.refreshAgents();
    this.bindWatch();
    this.publish();
  }
  async refreshAgents() {
    const agents = join(this.trackDir(), "AGENTS.md");
    const current = await readFile(agents, "utf8").catch(() => "");
    const generated = current.includes("\u042D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u0441\u043E\u0437\u0434\u0430\u043D \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u0434\u043E\u0441\u043A\u043E\u0439.");
    const stale = !current || current.includes("idea.json") || current.includes("tasks/DEV-1.json") || generated && !current.includes("## \u0422\u0438\u043F\u044B \u0441\u0442\u0430\u0442\u0443\u0441\u043E\u0432");
    if (stale) await writeFile(agents, AGENTS_MD, "utf8");
  }
  async collectTakenIds() {
    const taken = /* @__PURE__ */ new Set();
    const names = await this.listTaskFiles();
    for (const status of ["", ...await this.taskFolders()]) {
      const folder = status;
      const dir = folder ? join(this.tasksDir(), folder) : this.tasksDir();
      const entries = await readdir(dir).catch(() => []);
      for (const name of entries) {
        if (!name.toLowerCase().endsWith(".json") || !names.includes(name)) continue;
        try {
          const info = await stat(join(dir, name));
          if (!info.isFile()) continue;
          const raw = JSON.parse(stripBom(await readFile(join(dir, name), "utf8")));
          if (typeof raw.id === "string") taken.add(raw.id);
          if (typeof raw.legacyId === "string") taken.add(raw.legacyId);
        } catch {
        }
      }
    }
    return taken;
  }
  async migrateLegacy() {
    const taken = await this.collectTakenIds();
    for (const status of DEFAULT_STATUS_ORDER) {
      const file = join(this.trackDir(), `${status}.json`);
      let text;
      try {
        text = stripBom(await readFile(file, "utf8"));
      } catch {
        continue;
      }
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        this.extraErrors[`${status}.json`] = `${status}.json \u043D\u0435 \u0447\u0438\u0442\u0430\u0435\u0442\u0441\u044F. \u0424\u0430\u0439\u043B \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0430\u043D.`;
        continue;
      }
      if (!json || typeof json !== "object" || Array.isArray(json) || !Array.isArray(json.tasks)) {
        this.extraErrors[`${status}.json`] = `${status}.json \u0431\u0435\u0437 \u0441\u043F\u0438\u0441\u043A\u0430 \u0437\u0430\u0434\u0430\u0447. \u0424\u0430\u0439\u043B \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0430\u043D.`;
        continue;
      }
      let order = 0;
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
          order,
          polls: Array.isArray(src.polls) ? pollsFromArray(src.polls) : src.polls && typeof src.polls === "object" ? src.polls : {}
        };
        if (oldId && oldId !== id) body.legacyId = oldId;
        if (typeof body.createdAt !== "string") body.createdAt = (/* @__PURE__ */ new Date()).toISOString();
        if (typeof body.title !== "string") body.title = "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F";
        if (typeof body.description !== "string") body.description = "";
        await atomicWrite(this.taskPath(status, `${id}.json`), body);
        if (oldId) taken.add(oldId);
        taken.add(id);
        order += 1;
      }
      await unlink(file).catch(() => void 0);
    }
  }
  async shelveFlatTasks() {
    const names = await readdir(this.tasksDir()).catch(() => []);
    for (const name of names) {
      if (!name.toLowerCase().endsWith(".json")) continue;
      const from = join(this.tasksDir(), name);
      const info = await stat(from).catch(() => null);
      if (!info?.isFile()) continue;
      let raw;
      try {
        const json = JSON.parse(stripBom(await readFile(from, "utf8")));
        if (!json || typeof json !== "object" || Array.isArray(json)) continue;
        raw = json;
      } catch {
        continue;
      }
      const status = isStatus(raw.status) ? raw.status : this.fallbackStatus();
      raw.status = status;
      const dest = this.taskPath(status, name);
      if (await exists(dest)) {
        this.extraErrors[name] = `${name} \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0432 tasks/${status}. \u0424\u0430\u0439\u043B \u0432 \u043A\u043E\u0440\u043D\u0435 tasks \u043D\u0435 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0438\u0441\u0430\u043D.`;
        continue;
      }
      await atomicWrite(dest, raw);
      await unlink(from);
    }
  }
  async readTasks() {
    const next = [];
    const folders = ["", ...await this.taskFolders()];
    for (const folder of folders) {
      const dir = folder ? join(this.tasksDir(), folder) : this.tasksDir();
      const names = await readdir(dir).catch(() => []);
      for (const fileName of names) {
        if (!fileName.toLowerCase().endsWith(".json") || fileName.toLowerCase().endsWith(".tmp")) continue;
        const path = join(dir, fileName);
        const info = await stat(path).catch(() => null);
        if (!info?.isFile()) continue;
        try {
          const text = stripBom(await readFile(path, "utf8"));
          const json = JSON.parse(text);
          if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("\u0432 \u043A\u043E\u0440\u043D\u0435 \u043D\u0443\u0436\u0435\u043D \u043E\u0431\u044A\u0435\u043A\u0442");
          next.push({ folder, fileName, raw: json, error: null });
        } catch (error) {
          const message = error instanceof Error ? error.message : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
          next.push({ folder, fileName, raw: { id: fileName.replace(/\.json$/i, "") }, error: `${fileName}: ${message}` });
        }
      }
    }
    this.stored = next;
  }
  async normalizeTasks() {
    for (const task of this.stored) {
      if (task.error) continue;
      const raw = task.raw;
      const stem = task.fileName.replace(/\.json$/i, "");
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
      if (typeof raw.order !== "number" || !Number.isFinite(raw.order)) {
        const match = /-(\d+)$/.exec(stem);
        raw.order = match ? Number(match[1]) : 0;
        fix = true;
      }
      if (Array.isArray(raw.polls)) {
        raw.polls = pollsFromArray(raw.polls);
        fix = true;
      }
      if (task.folder !== desired) fix = true;
      if (!fix) continue;
      try {
        await atomicWrite(this.taskPath(desired, task.fileName), raw);
        if (task.folder !== desired) await unlink(this.locate(task)).catch(() => void 0);
        task.folder = desired;
      } catch (error) {
        task.error = error instanceof Error ? error.message : "\u043D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0438\u0441\u0430\u0442\u044C";
      }
    }
  }
  async syncNextNumber() {
    if (this.settingsError) return;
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
    const raw = await this.readTaskFile(task);
    const changed = mutate(raw);
    if (!changed) return;
    if (touchUpdated) raw.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const folder = this.knownStatus(raw.status);
    raw.status = folder;
    await atomicWrite(this.taskPath(folder, task.fileName), raw);
    if (task.folder !== folder) await unlink(this.locate(task)).catch(() => void 0);
    task.folder = folder;
    task.raw = raw;
  }
  async readTaskFile(task) {
    const text = stripBom(await readFile(this.locate(task), "utf8"));
    const json = JSON.parse(text);
    if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error(`${task.fileName}: \u0432 \u043A\u043E\u0440\u043D\u0435 \u043D\u0443\u0436\u0435\u043D \u043E\u0431\u044A\u0435\u043A\u0442`);
    return json;
  }
  async readSettingsFile() {
    const text = stripBom(await readFile(join(this.trackDir(), "settings.json"), "utf8"));
    const json = JSON.parse(text);
    if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("settings.json: \u0432 \u043A\u043E\u0440\u043D\u0435 \u043D\u0443\u0436\u0435\u043D \u043E\u0431\u044A\u0435\u043A\u0442");
    return json;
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
      const message = error instanceof Error ? error.message : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
      this.settingsError = message.startsWith("settings.json") ? message : `settings.json: ${message}`;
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
  view() {
    if (!this.root) throw new Error("\u041F\u0440\u043E\u0435\u043A\u0442 \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0442");
    const columns2 = {};
    const statuses = {};
    const fileErrors = { ...this.extraErrors };
    for (const status of this.statusIds()) {
      const entry = this.statusMap()[status];
      const kind = isKind(entry.kind) ? entry.kind : "idea";
      statuses[status] = {
        title: typeof entry.title === "string" && entry.title.trim() ? entry.title.trim() : status,
        kind,
        description: typeof entry.description === "string" ? entry.description : ""
      };
      columns2[status] = this.ordered(status).map((task) => viewTask(task.raw)).filter((task) => task !== null);
    }
    for (const task of this.stored) {
      if (task.error) fileErrors[task.fileName] = task.error;
    }
    if (this.settingsError) fileErrors.settings = this.settingsError;
    return {
      path: this.root,
      name: this.projectName(),
      statuses,
      columns: columns2,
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

// tmp/migrate-folders.ts
var root = "E:\\projectsUnity\\DeadAndreas";
var store = new ProjectStore(() => void 0);
var state = await store.open(root);
var columns = Object.fromEntries(
  Object.entries(state.columns).map(([status, tasks]) => [
    status,
    tasks.map((task) => ({
      id: task.id,
      polls: Object.keys(task.polls),
      updatedAt: task.updatedAt ?? null
    }))
  ])
);
console.log(JSON.stringify({ name: state.name, errors: state.fileErrors, statuses: state.statuses, columns }, null, 2));
await store.close();
async function walk(dir, prefix = "") {
  const names = await readdir2(dir, { withFileTypes: true });
  const out = [];
  for (const entry of names) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...await walk(join2(dir, entry.name), rel));
    else out.push(rel);
  }
  return out;
}
console.log((await walk(join2(root, ".aitrack"))).sort().join("\n"));
