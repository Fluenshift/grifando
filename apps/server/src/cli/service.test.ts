import { describe, expect, it } from "vitest";

import { launchdAgent, systemdUnit } from "./service";
import type { ServiceSetup } from "./service";

const LINUX: ServiceSetup = {
  dataDirectory: "/home/ana/.local/share/grifando/pglite",
  envFile: "/opt/grifando/apps/server/.env",
  migrationsPath: "/opt/grifando/packages/db/src/migrations",
  nodePath: "/usr/bin/node",
  port: 3001,
  serverPath: "/opt/grifando/apps/server/dist/index.mjs",
  webDistPath: "/opt/grifando/apps/web/dist",
  workingDirectory: "/opt/grifando/apps/server",
};

describe("systemdUnit", () => {
  it("runs the built server in the local profile at login, restarting it when it fails", () => {
    expect(systemdUnit(LINUX)).toBe(
      [
        "[Unit]",
        "Description=Grifando, the local profile (docs/adr/0058)",
        "",
        "[Service]",
        'ExecStart="/usr/bin/node" "--env-file-if-exists=/opt/grifando/apps/server/.env" "/opt/grifando/apps/server/dist/index.mjs"',
        "WorkingDirectory=/opt/grifando/apps/server",
        'Environment="DATA_DIRECTORY=/home/ana/.local/share/grifando/pglite"',
        'Environment="MIGRATIONS_PATH=/opt/grifando/packages/db/src/migrations"',
        'Environment="NODE_ENV=production"',
        'Environment="SERVER_HOST=127.0.0.1"',
        'Environment="SERVER_PORT=3001"',
        'Environment="WEB_DIST_PATH=/opt/grifando/apps/web/dist"',
        "Restart=on-failure",
        "RestartSec=5",
        "",
        "[Install]",
        "WantedBy=default.target",
        "",
      ].join("\n")
    );
  });

  it("keeps a path with spaces whole", () => {
    expect(
      systemdUnit({ ...LINUX, dataDirectory: "/home/ana/my data/pglite" })
    ).toContain('Environment="DATA_DIRECTORY=/home/ana/my data/pglite"');
  });
});

describe("launchdAgent", () => {
  it("runs the built server in the local profile at login, restarting it when it fails", () => {
    expect(
      launchdAgent({
        dataDirectory: "/Users/ana/Library/Application Support/Grifando/pglite",
        envFile: "/Users/ana/grifando/apps/server/.env",
        migrationsPath: "/Users/ana/grifando/packages/db/src/migrations",
        nodePath: "/usr/local/bin/node",
        port: 3100,
        serverPath: "/Users/ana/grifando/apps/server/dist/index.mjs",
        webDistPath: "/Users/ana/grifando/apps/web/dist",
        workingDirectory: "/Users/ana/grifando/apps/server",
      })
    ).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
        '<plist version="1.0">',
        "<dict>",
        "  <key>Label</key>",
        "  <string>com.fluenshift.grifando</string>",
        "  <key>ProgramArguments</key>",
        "  <array>",
        "    <string>/usr/local/bin/node</string>",
        "    <string>--env-file-if-exists=/Users/ana/grifando/apps/server/.env</string>",
        "    <string>/Users/ana/grifando/apps/server/dist/index.mjs</string>",
        "  </array>",
        "  <key>WorkingDirectory</key>",
        "  <string>/Users/ana/grifando/apps/server</string>",
        "  <key>EnvironmentVariables</key>",
        "  <dict>",
        "    <key>DATA_DIRECTORY</key>",
        "    <string>/Users/ana/Library/Application Support/Grifando/pglite</string>",
        "    <key>MIGRATIONS_PATH</key>",
        "    <string>/Users/ana/grifando/packages/db/src/migrations</string>",
        "    <key>NODE_ENV</key>",
        "    <string>production</string>",
        "    <key>SERVER_HOST</key>",
        "    <string>127.0.0.1</string>",
        "    <key>SERVER_PORT</key>",
        "    <string>3100</string>",
        "    <key>WEB_DIST_PATH</key>",
        "    <string>/Users/ana/grifando/apps/web/dist</string>",
        "  </dict>",
        "  <key>RunAtLoad</key>",
        "  <true/>",
        "  <key>KeepAlive</key>",
        "  <dict>",
        "    <key>SuccessfulExit</key>",
        "    <false/>",
        "  </dict>",
        "</dict>",
        "</plist>",
        "",
      ].join("\n")
    );
  });

  it("escapes what XML reads as markup", () => {
    expect(
      launchdAgent({ ...LINUX, dataDirectory: "/Users/ana/R&D <old>/pglite" })
    ).toContain("<string>/Users/ana/R&amp;D &lt;old&gt;/pglite</string>");
  });
});
