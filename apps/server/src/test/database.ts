// A database for the persistence tests: PGlite in a fresh temporary directory with the product
// migrations applied, acting for the local Learner under the configuration of the local
// profile. Ported from PE apps/server/src/test/database.ts, whose SQLite file it replaces.
//
// Creating a PGlite cluster and applying every migration takes about 1.8 seconds, which made
// database setup most of the server suite (#112). Each test therefore starts from a copy of one
// migrated data directory, which takes about 0.2 seconds. The template sits in the system
// temporary directory under a hash of the migrations and the lockfile, so a new migration or a
// new PGlite gets a new template, and every worker and checkout reuses it. The layer still opens
// the copy through `Database.layer`, whose migrator then finds nothing left to apply.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { Database } from "@grifando/db";
import { ServerConfig } from "@grifando/env";
import { ConfigProvider, Effect, Layer } from "effect";

import { CurrentLearner } from "../learner-identity";

const MIGRATIONS = path.resolve(
  import.meta.dirname,
  "../../../../packages/db/src/migrations"
);
const LOCKFILE = path.resolve(
  import.meta.dirname,
  "../../../../pnpm-lock.yaml"
);

// What a template holds depends on the migrations and on the PGlite and Drizzle versions,
// which the lockfile pins.
const templateKey = async () => {
  const entries = await readdir(MIGRATIONS, {
    recursive: true,
    withFileTypes: true,
  });
  const files = [
    ...entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .toSorted(),
    LOCKFILE,
  ];
  const hash = createHash("sha256").update(
    files.map((file) => path.relative(MIGRATIONS, file)).join("\n")
  );
  for (const content of await Promise.all(
    files.map((file) => readFile(file))
  )) {
    hash.update(content);
  }
  return hash.digest("hex").slice(0, 16);
};

// Migrates a new data directory beside `target`, then moves it into place in one rename, so a
// template is never seen half written. Workers that race build one each; the first rename wins.
const buildTemplate = async (target: string) => {
  const scratch = await mkdtemp(`${target}-`);
  const dataDir = path.join(scratch, "pglite");
  await Effect.runPromise(
    Effect.scoped(
      Layer.build(Database.pglite({ dataDir, migrationsFolder: MIGRATIONS }))
    )
  );
  await rename(dataDir, target).catch((error: unknown) => {
    if (!existsSync(target)) {
      throw error;
    }
  });
  await rm(scratch, { force: true, recursive: true });
};

let template: Promise<string> | undefined;

const migratedTemplate = () => {
  template ??= templateKey().then(async (key) => {
    const target = path.join(tmpdir(), `grifando-pglite-${key}`);
    if (!existsSync(target)) {
      await buildTemplate(target);
    }
    return target;
  });
  return template;
};

/**
 * The local profile's configuration, its `Database` over the PGlite data directory, and the
 * local Learner: what a persistence test or the Docker smoke's seed runs against.
 */
export const localProfileLayer = (dataDirectory: string) => {
  const config = ServerConfig.layer.pipe(
    Layer.provide(
      ConfigProvider.layer(
        ConfigProvider.fromEnvRecord({
          DATA_DIRECTORY: dataDirectory,
          MIGRATIONS_PATH: MIGRATIONS,
        })
      )
    )
  );
  return Layer.mergeAll(
    Database.layer.pipe(Layer.provide(config)),
    config,
    CurrentLearner.local
  );
};

export const makeTemporaryDatabase = () =>
  Promise.all([
    migratedTemplate(),
    mkdtemp(path.join(tmpdir(), "grifando-")),
  ]).then(async ([source, directory]) => {
    const dataDirectory = path.join(directory, "pglite");
    await cp(source, dataDirectory, { recursive: true });
    return { directory, layer: localProfileLayer(dataDirectory) };
  });

/**
 * A database as it stood before the first migration whose SQL holds `marker`, for a test of the
 * rows that migration finds: `earlier` is the `Database` over a fresh data directory with only
 * the migrations before it applied, where a test stores rows the way the schema then did, and
 * `layer` is the local profile over the same directory, which applies the rest when it opens, as
 * an upgraded server does.
 */
export const makeDatabaseBefore = async (marker: string) => {
  const directory = await mkdtemp(path.join(tmpdir(), "grifando-"));
  const journal = JSON.parse(
    await readFile(path.join(MIGRATIONS, "meta", "_journal.json"), "utf-8")
  ) as { readonly entries: readonly { readonly tag: string }[] };
  const statements = await Promise.all(
    journal.entries.map((entry) =>
      readFile(path.join(MIGRATIONS, `${entry.tag}.sql`), "utf-8")
    )
  );
  const cut = statements.findIndex((statement) => statement.includes(marker));
  if (cut === -1) {
    throw new Error(`No migration holds ${marker}`);
  }
  const earlierMigrations = path.join(directory, "migrations");
  const kept = journal.entries.slice(0, cut);
  await mkdir(path.join(earlierMigrations, "meta"), { recursive: true });
  await writeFile(
    path.join(earlierMigrations, "meta", "_journal.json"),
    JSON.stringify({ ...journal, entries: kept })
  );
  await Promise.all(
    kept.map((entry) =>
      cp(
        path.join(MIGRATIONS, `${entry.tag}.sql`),
        path.join(earlierMigrations, `${entry.tag}.sql`)
      )
    )
  );
  const dataDirectory = path.join(directory, "pglite");
  return {
    directory,
    earlier: Database.pglite({
      dataDir: dataDirectory,
      migrationsFolder: earlierMigrations,
    }),
    layer: localProfileLayer(dataDirectory),
  };
};
