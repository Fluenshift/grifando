# 0058. The local profile runs as the Learner's user service, and its interface installs as a web app

- Status: Accepted on 2026-12-15 by the session (ADR 0020), in #464. Jhefferson chose it the
  same day among three options a session laid out (a user service with an installable web app,
  the same with a Tauri shell, Docker always on), as the safe choice for now.

## Context

- Each agent's hook sends each prompt to the `local` profile at `http://127.0.0.1:3001` and queues
  it while nothing answers (ADR 0057). The local profile runs only when the Learner starts it by
  hand, with `pnpm docker:up` or with Node, so prompts pile up in the queue in between.
- Jhefferson wants Grifando to feel native, the way WakaTime does: one Learner, on their own
  machine, with nothing remote but the requests to the language models. A browser extension that
  captures the issues and pull requests the Learner writes is planned (#453), and it needs a local
  server to send to, as the hooks do.
- He ruled Electron out for the resources it takes: a whole Chromium for one application.

## Decision

1. A `grifando` command runs the `local` profile as a service of the Learner's user, started at
   login and without Docker: a systemd user unit on Linux, a launchd agent on macOS.
   `grifando start`, `stop` and `status` drive it, and `grifando hook install <agent>` installs a
   hook (ADR 0057). Its data lives in the user's data directory (`~/.local/share/grifando` on
   Linux) unless the Learner names another, such as a checkout's `.data`.
2. The interface stays the SPA the service serves at `127.0.0.1`. A web app manifest and icons
   let the browser install it, for a window and an icon of its own.
3. Only the requests to the models leave the machine. The `hosted` profile keeps what it has and
   takes no new work from #464; a remote target for the hooks, with a key per Learner (#464's
   third option), is not built.
4. A native shell comes only if a tray or notifications prove worth it, and then a light one,
   such as Tauri on the system's webview, around the same address. The service does not change
   for it.
5. The command runs the checkout's build. An npm package or a single binary is a later unit.

## Consequences

- The `local` profile answers whenever the Learner is logged in, so the hooks' queue drains on
  the next prompt, and the browser extension gets a fixed address.
- The service and `pnpm docker:up` publish the same port, so the Learner runs one of them.
- The web app's icon waits for the logo (#333); a provisional mark stands in until then.
- Electron or Tauri can still open the same address later, so this choice locks nothing in.

## Alternatives

- A Tauri application now: a tray and notifications, at the cost of a Rust toolchain in CI and a
  signed installer for each system, before anyone knows they are needed.
- Docker always on, restarting by itself: no new code, but it needs the Docker daemon (Docker
  Desktop on macOS), and it does not feel like an application.
- Electron: a Chromium for one application, which Jhefferson ruled out.
- A remote target with a key per Learner, as WakaTime's API: it needs a Learner identity (HR-01),
  and every prompt would leave the machine before the Learner chooses one.
