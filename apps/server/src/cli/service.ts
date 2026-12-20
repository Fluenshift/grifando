// The user service that runs the `local` profile (docs/adr/0058, #477), as the text of a systemd
// user unit on Linux and of a launchd agent on macOS. The keys stay in the checkout's
// `apps/server/.env`, which Node reads at start, so that no unit file holds a secret.

/** Where the service's program, data and files are, all absolute. */
export interface ServiceSetup {
  readonly dataDirectory: string;
  readonly envFile: string;
  readonly migrationsPath: string;
  readonly nodePath: string;
  readonly port: number;
  readonly serverPath: string;
  readonly webDistPath: string;
  readonly workingDirectory: string;
}

/** The launchd label, and the systemd unit's name. */
export const SERVICE_LABEL = "com.fluenshift.grifando";
export const SYSTEMD_UNIT = "grifando.service";

// The server's command line, and the variables of a built server in the local profile
// (packages/env), in the order both files list them.
const commandOf = (setup: ServiceSetup) => [
  setup.nodePath,
  `--env-file-if-exists=${setup.envFile}`,
  setup.serverPath,
];

const variablesOf = (
  setup: ServiceSetup
): readonly (readonly [string, string])[] => [
  ["DATA_DIRECTORY", setup.dataDirectory],
  ["MIGRATIONS_PATH", setup.migrationsPath],
  ["NODE_ENV", "production"],
  // The local profile has no sign-in: a SERVER_HOST left in `.env` must not put it on the LAN
  // (#493). Node's --env-file never overrides a variable the service already set.
  ["SERVER_HOST", "127.0.0.1"],
  ["SERVER_PORT", String(setup.port)],
  ["WEB_DIST_PATH", setup.webDistPath],
];

// The command refuses paths holding `"`, `\`, `%` or `$` (`./grifando.ts`), so double quotes keep
// each value whole, spaces included, and systemd rewrites none of it.
const quoted = (value: string) => `"${value}"`;

export const systemdUnit = (setup: ServiceSetup): string =>
  [
    "[Unit]",
    "Description=Grifando, the local profile (docs/adr/0058)",
    "",
    "[Service]",
    `ExecStart=${commandOf(setup).map(quoted).join(" ")}`,
    `WorkingDirectory=${setup.workingDirectory}`,
    ...variablesOf(setup).map(
      ([name, value]) => `Environment=${quoted(`${name}=${value}`)}`
    ),
    "Restart=on-failure",
    "RestartSec=5",
    "",
    "[Install]",
    "WantedBy=default.target",
    "",
  ].join("\n");

const XML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};

const xmlText = (value: string) =>
  value.replaceAll(
    /[&<>]/gu,
    (character) => XML_ESCAPES[character] ?? character
  );

const element = (name: string, value: string) =>
  `<${name}>${xmlText(value)}</${name}>`;

/** The port a service's file names, as `systemdUnit` and `launchdAgent` write it. */
export const portOfService = (text: string): number | undefined => {
  const digits = /SERVER_PORT(?:=|<\/key>\s*<string>)(?<port>\d{1,5})\b/u.exec(
    text
  )?.groups?.port;
  return digits === undefined ? undefined : Number(digits);
};

export const launchdAgent = (setup: ServiceSetup): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    "<dict>",
    `  ${element("key", "Label")}`,
    `  ${element("string", SERVICE_LABEL)}`,
    `  ${element("key", "ProgramArguments")}`,
    "  <array>",
    ...commandOf(setup).map((argument) => `    ${element("string", argument)}`),
    "  </array>",
    `  ${element("key", "WorkingDirectory")}`,
    `  ${element("string", setup.workingDirectory)}`,
    `  ${element("key", "EnvironmentVariables")}`,
    "  <dict>",
    ...variablesOf(setup).flatMap(([name, value]) => [
      `    ${element("key", name)}`,
      `    ${element("string", value)}`,
    ]),
    "  </dict>",
    `  ${element("key", "RunAtLoad")}`,
    "  <true/>",
    `  ${element("key", "KeepAlive")}`,
    "  <dict>",
    `    ${element("key", "SuccessfulExit")}`,
    "    <false/>",
    "  </dict>",
    "</dict>",
    "</plist>",
    "",
  ].join("\n");
