// Every checkout keeps LF line endings, whatever the platform and its core.autocrlf (#391):
// .gitattributes checks every text file out with LF, keeps images and fonts binary, and the
// index holds no CRLF.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

import { repoRoot } from "./repository.ts";

interface Entry {
  readonly index: string;
  readonly attributes: string;
  readonly file: string;
}

// `git ls-files --eol` prints "i/<index eol> w/<worktree eol> attr/<attributes>\t<path>".
const trackedEntries = (): Entry[] =>
  execFileSync("git", ["ls-files", "--eol", "-z"], {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter((line) => line !== "")
    .map((line) => {
      const [info = "", file = ""] = line.split("\t");
      const [index = ""] = info.split(" ");
      return {
        index: index.slice("i/".length),
        attributes: info.slice(info.indexOf("attr/") + "attr/".length).trim(),
        file,
      };
    });

const attribute = (file: string, name: string): string =>
  execFileSync("git", ["check-attr", name, "--", file], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .trim()
    .split(": ")
    .at(-1) ?? "";

describe("line endings", () => {
  it("keeps CRLF out of the index", () => {
    assert.deepEqual(
      trackedEntries()
        .filter((entry) => entry.index === "crlf" || entry.index === "mixed")
        .map((entry) => entry.file),
      []
    );
  });

  it("checks every tracked text file out with LF", () => {
    assert.deepEqual(
      trackedEntries()
        .filter((entry) => entry.index !== "-text")
        .filter((entry) => !entry.attributes.includes("eol=lf"))
        .map((entry) => entry.file),
      []
    );
  });

  it("keeps images and fonts binary", () => {
    assert.deepEqual(
      [
        "a.png",
        "a.jpg",
        "a.jpeg",
        "a.gif",
        "a.webp",
        "a.avif",
        "a.ico",
        "a.woff",
        "a.woff2",
        "a.ttf",
        "a.otf",
      ].filter((file) => attribute(file, "binary") !== "set"),
      []
    );
  });

  it("keeps SVG images as text", () => {
    assert.equal(attribute("a.svg", "eol"), "lf");
  });
});
