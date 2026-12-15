// Whether a text holds a credential (#469), by the shapes credentials are known to take: a
// provider's key prefix followed by the key's characters, a private key block, or a JSON Web
// Token. A commit SHA, a checksum or a UUID takes none of these shapes, so prompts that name one
// stay. No letter, digit, `_` or `-` stands right before a prefix, so `task-` holds no `sk-`.
// Isomorphic.

const CREDENTIAL_SHAPES: readonly RegExp[] = [
  // OpenAI, Anthropic (`sk-ant-`) and OpenRouter (`sk-or-`) keys: a digit tells one from a word.
  /(?<![\w-])sk-(?=[\w-]*\d)[\w-]{20,}/u,
  // GitHub's tokens, classic and fine-grained.
  /(?<![\w-])gh[oprsu]_[A-Za-z\d]{30,}/u,
  /(?<![\w-])github_pat_\w{22,}/u,
  // GitLab, Slack, AWS, Google, Hugging Face and npm.
  /(?<![\w-])glpat-[\w-]{20,}/u,
  /(?<![\w-])xox[abeoprs]-[\w-]{10,}/u,
  /(?<![\w-])(?:AKIA|ASIA)[A-Z\d]{16}(?![\w-])/u,
  /(?<![\w-])AIza[\w-]{35}/u,
  /(?<![\w-])hf_[A-Za-z\d]{30,}/u,
  /(?<![\w-])npm_[A-Za-z\d]{36}/u,
  // A private key block, and a JSON Web Token.
  /-{5}BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-{5}/u,
  /(?<![\w-])eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/u,
];

/** True when the text holds an API key, a token or a private key. */
export const carriesCredential = (text: string): boolean =>
  CREDENTIAL_SHAPES.some((shape) => shape.test(text));
