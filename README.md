# Grifando

One product from two: Prompt Evolution's reproducible evaluation of the English in real text, and old Grifando's practice loop built from a learner's own mistakes, whose name it took (ADR 0045).

The merge is done (ADR 0044): its plan, ledger and characterization tests stay in git history, at 8a379e2. The decisions live in [`docs/adr/`](./docs/adr/), the product documents in [`docs/product/`](./docs/product/), and the rules for agents in [`AGENTS.md`](./AGENTS.md).

## Requirements

Node 26.13.0 and pnpm 12.18.0, which `mise.toml` pins: with [mise](https://mise.jdx.dev/), run `mise trust` once in the clone.

One `OPENROUTER_API_KEY` runs both the Judge and the Trainer.

## Commands

```bash
pnpm install --frozen-lockfile   # install and patch TypeScript and oxlint with Effect diagnostics
pnpm verify                      # static checks, the tests that need no Docker, and the build
pnpm test                        # unit and integration tests
pnpm test:postgres               # the Database service against Postgres 17: set DEPLOY_PROFILE=hosted and DATABASE_URL
pnpm db:generate                 # write the next migration from the Drizzle schema
pnpm dev                         # Vite for the web app; it proxies /api to a server started on port 3000
pnpm build                       # server bundle and SPA build
pnpm docker:smoke                # build and check the image in the local and hosted profiles (gate G6)
```

## Local profile in Docker

The image runs one non-root process that serves the API and the web app. Compose publishes it on `127.0.0.1:3001` only, runs it as the invoking user and keeps its data in `./.data`.

```bash
pnpm docker:up                   # build and start it
pnpm docker:logs                 # follow its logs
pnpm docker:down                 # stop and remove the container; the data stays in ./.data
```

## Local profile as a service

The `grifando` command runs the built server as a service of your user (ADR 0058): a systemd user unit on Linux, a launchd agent on macOS. It starts at login, without Docker, on `127.0.0.1:3001`, the address the capture hook sends to, and reads the AI keys from `apps/server/.env`, so no service file holds a key. After `pnpm build`:

```bash
node apps/server/dist/grifando.mjs service install                    # data in your user's data directory
node apps/server/dist/grifando.mjs service install --data .data/pglite # or keep the Docker profile's data
node apps/server/dist/grifando.mjs status                             # running, and answering?
node apps/server/dist/grifando.mjs stop                               # or start
node apps/server/dist/grifando.mjs service uninstall                  # the data stays
```

Without `--data`, the data lives in `~/.local/share/grifando/pglite` on Linux and in `~/Library/Application Support/Grifando/pglite` on macOS. The service and `pnpm docker:up` publish the same port: run one of them. A rebuild takes effect after `grifando stop` and `grifando start`.

## Capturing prompts

Grifando's hook sends each prompt you type into Claude Code or Codex to your local Grifando as you send it (ADR 0057), and Coletados lists it until you evaluate it or set it aside; no model reads it before. After `pnpm build`, install it once per agent and restart the agent:

```bash
node apps/server/dist/grifando.mjs hook install claude-code   # writes ~/.claude/settings.json, keeping a backup
node apps/server/dist/grifando.mjs hook install codex         # writes ~/.codex/hooks.json; trust the hook in Codex
node apps/server/dist/grifando.mjs hook uninstall claude-code
```

`node apps/server/dist/grifando-hook.mjs install|uninstall <agent>` does the same, except that it reads no service's port: give it `--url` when the service runs on another one.

The hook sends to the installed service's port on `127.0.0.1`, which is 3001 unless `service install` was given `--port`, or to the http(s) address given with `--url` at install. When Grifando is not running, prompts wait in `~/.local/state/grifando/queue`, readable by you only, and go with the next prompt, however long Grifando stayed away (ADR 0059); uninstalling an agent's hook removes that agent's prompts from the queue. The hook prints nothing, exits within about two seconds, and never blocks a prompt. Prompts in Portuguese, commands and prompts of a few words are not kept.

### Checking a prompt before sending it

`grifando check FILE` shows a prompt's Findings without changing the prompt (ADR 0064). It is off until you name it as your agent's external editor, for one session or in your shell's profile:

```bash
VISUAL="node $PWD/apps/server/dist/grifando.mjs check" codex   # from the checkout
```

Then the agent's external editor shortcut (`Ctrl+G` in Claude Code) shows the Findings, and Enter takes you back to the prompt, to fix it yourself or send it as it is. The check is an Evaluation as any other: it uses your AI key and joins History and Progress. A prompt that holds a credential is not sent. Without Grifando running, nothing changes. In Claude Code, keep "Show last response in external editor" off, or the check reads that response too.

## License

Source-available under the [PolyForm Noncommercial License 1.0.0](./LICENSE) (ADR 0047): anyone may read, run, change and share Grifando for a noncommercial purpose. Commercial use needs a license from Fluenshift.
