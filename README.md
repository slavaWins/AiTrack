<p align="center">
  <img src="build/icon.png" alt="AiTrack" width="160">
</p>

<h1 align="center">AiTrack</h1>

<p align="center">
  A local task board for a project — shared by people and AI agents.
</p>

<p align="center">
  <b>English</b> | <a href="README.ru.md">Русский</a>
</p>

---

## What is it

AiTrack is a desktop app (Windows, macOS, Linux) that keeps a kanban board right inside your project folder. You open a project — the app creates a `.aitrack` folder in it and stores every task as a plain JSON file.

The board is built to work together with AI coding agents (Claude Code, Codex, Cursor and others):

- **You** create tasks and move them between columns: *Idea → Planning → In work → Closed*.
- **The AI** reads the board, estimates task complexity, asks clarifying questions as polls (yes/no or free text) and works on tasks in the right column.
- **You** answer the questions directly in the app — the AI picks up the answers from the task file.

Each column has a *kind* that tells the AI what to do: just discuss an idea, make a plan without coding, implement, or leave it alone. The app writes an `AGENTS.md` instruction file and an `INDEX.md` summary, so the agent reads one short table instead of the whole board.

## Why

Chatting with an AI about a project loses context: questions get buried in the conversation, plans live in your head. AiTrack keeps tasks, plans, questions and answers in the repository, next to the code — the AI and you see the same picture, and it is versioned with git.

## Screenshots

<p align="center">
  <img src="doc/start.png" alt="Start screen" width="800">
</p>

<p align="center">
  <img src="doc/project.png" alt="Project board" width="800">
</p>

## Project structure on disk

```
your-project/
└── .aitrack/
    ├── AGENTS.md      # instructions for the AI (generated)
    ├── INDEX.md       # one line per active task (generated)
    ├── settings.json  # project name, columns, next task number
    ├── board.json     # card order in columns
    ├── tasks/         # active tasks: DEV-1.json, DEV-2.json …
    └── archive/       # tasks from closed and hidden columns
```

## Is it safe?

Yes. Here is exactly how it works:

- **No tracking, no analytics, no telemetry.** The app collects nothing about you or your projects.
- **No hidden HTTP requests.** There is no network code in the app at all — no `fetch`, no update checks, no external services. You can verify this yourself: the source code is entirely in this repository.
- **No servers.** AiTrack does not connect anywhere. There is no account, no cloud, no sync.
- **Everything stays on your computer.** Tasks are ordinary files in your project's `.aitrack` folder. Only you (and the AI agent you run yourself) can read them.
- **Releases are built automatically.** Installers are built by GitHub Actions straight from the source code in this repository ([workflow](.github/workflows/release.yml)), on clean GitHub machines. Nobody builds them by hand, so nothing extra can be mixed into the build. The build log for every release is public in the *Actions* tab.

> Note: the installers are not code-signed yet, so Windows SmartScreen or macOS Gatekeeper may show a warning on first launch.

## Download

Get the latest version from [Releases](https://github.com/slavaWins/AiTracker/releases):

- Windows — `.exe`
- macOS — `.dmg`
- Linux — `.AppImage` or `.deb`

## Build from source

Requires Node.js 22.

```bash
git clone https://github.com/slavaWins/AiTracker.git
cd AiTracker
npm ci
npm run dev     # run in development mode
npm run dist    # build an installer into dist/
```
