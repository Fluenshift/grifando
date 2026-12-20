import { describe, expect, it } from "vitest";

import { carriesCredential } from "./credential";

// Every fake credential is built at run time, so that gitleaks (G7) finds no key-shaped literal
// in the source.
const PRIVATE_KEY = [
  ["-----BEGIN", "OPENSSH PRIVATE KEY-----"].join(" "),
  "b3BlbnNzaC1rZXktdjE".repeat(3),
  ["-----END", "OPENSSH PRIVATE KEY-----"].join(" "),
].join("\n");

describe("carriesCredential", () => {
  it.each([
    ["an OpenRouter key", `sk-or-v1-${"0a".repeat(32)}`],
    ["an Anthropic key", `sk-ant-api03-${"Ab3_".repeat(24)}`],
    ["an OpenAI project key", `sk-proj-${"x9Y-".repeat(12)}`],
    ["a GitHub token", `ghp_${"a1B".repeat(12)}`],
    ["a GitHub app token", `ghs_${"Q7w".repeat(12)}`],
    ["a GitHub fine-grained token", `github_pat_${"11AB_".repeat(16)}`],
    ["a GitLab token", `glpat-${"Zx8".repeat(7)}`],
    ["a Slack token", `xoxb-${"1234567890-".repeat(2)}${"Ab1".repeat(8)}`],
    ["an AWS access key id", `AKIA${"7Q".repeat(8)}`],
    ["an AWS temporary access key id", `ASIA${"R2".repeat(8)}`],
    ["a Google API key", `AIza${"Sy3".repeat(11)}xy`],
    ["a Hugging Face token", `hf_${"Qw4".repeat(12)}`],
    ["an npm token", `npm_${"Er5".repeat(12)}`],
    ["a private key", PRIVATE_KEY],
    ["a Stripe live key", `${"sk"}_live_${"4eC3".repeat(6)}`],
    ["a Stripe restricted key", `${"rk"}_live_${"9Zq2".repeat(6)}`],
    ["a SendGrid key", `${"SG"}.${"aB3-".repeat(5)}.${"cD4_".repeat(8)}`],
    ["a Google OAuth token", `${"ya29"}.${"a0Af".repeat(8)}`],
    ["a bearer header", `Authorization: Bearer ${"opq7".repeat(8)}`],
    [
      "a bearer header in lowercase",
      `authorization: bearer ${"opq7".repeat(8)}`,
    ],
    [
      "a connection string with a password",
      `postgres://app:${"s3cr".repeat(3)}@db.internal:5432/main`,
    ],
    [
      "a connection string with a password and no user",
      `redis://:${"s3cr".repeat(3)}@cache.internal:6379/0`,
    ],
    ["a database URL line", `DATABASE_URL=${"mysql"}://db.internal/main`],
    ["a secret env line", `SESSION_SECRET=${"f00d".repeat(8)}`],
    ["a password assignment", `password=${"hunter".repeat(2)}`],
    ["an api_key in a query string", `/v1/items?api_key=${"Kq8".repeat(8)}`],
    [
      "a PGP private key block",
      ["-----BEGIN", "PGP PRIVATE KEY BLOCK-----"].join(" "),
    ],
    [
      "a JSON Web Token",
      `eyJ${"hbGciOi".repeat(3)}.eyJ${"zdWIiOi".repeat(3)}.${"Sf1K".repeat(8)}`,
    ],
  ])("finds %s inside a prompt", (_name, credential) => {
    expect(
      carriesCredential(`Try this one: ${credential} and tell me if it works`)
    ).toBe(true);
  });

  it("finds a key that opens the prompt", () => {
    expect(carriesCredential(`sk-or-v1-${"7c".repeat(32)} try this key`)).toBe(
      true
    );
  });

  // Real prompts ask to verify downloads by checksum, and they stay.
  it.each([
    ["a commit SHA", `Revert ${"3f6c2a91b0".repeat(4)} and push`],
    ["a sha256 checksum", `Verify the file against ${"9f".repeat(32)} please`],
    ["an md5 checksum", `The md5 is ${"b4".repeat(16)}, is it right?`],
    ["a UUID", "Resume run 3c9b1f62-7d1e-4a8b-9f0e-2b6d5c4a3e19 please"],
    [
      "a long hyphenated word",
      "Explain internationalization-and-localization-considerations2 here",
    ],
    [
      "a word that ends in sk before a hyphen",
      "Run the task-runner-for-every-package-in-repo2 now",
    ],
    ["a key prefix with too little after it", "Is the sk-or-v1 prefix right?"],
    ["a key prefix with a word after it", "Is sk-or-test a valid key?"],
    [
      "a key prefix with no digit after it",
      "Name it sk-learning-materials-overview",
    ],
    ["the words of a key block", "Where does the private key go?"],
    ["a URL with a port", "Open https://localhost:5173/settings and look"],
    ["a URL with a user only", "Clone ssh://git@github.com/org/repo.git"],
    ["code that assigns a token", "Why does const token = getToken() fail?"],
    ["an env line that names a variable", "Set DATABASE_URL=$PROD_URL in CI"],
    ["the word bearer", "Which header carries the Bearer token?"],
    [
      "the word bearer before a long word",
      "Bearer authentication/authorization or bearer authentication/authorization?",
    ],
    ["a sentence about passwords", "The password field should accept 64 chars"],
  ])("finds nothing in %s", (_name, text) => {
    expect(carriesCredential(text)).toBe(false);
  });
});
