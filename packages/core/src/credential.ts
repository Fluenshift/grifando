// Whether a text holds a credential (#469), by the shapes credentials are known to take: a
// provider's key prefix followed by the key's characters, a private key block, or a JSON Web
// Token, a bearer token, a password inside a URL, or a secret assigned in an environment line or
// a query string. A commit SHA, a checksum or a UUID takes none of these shapes, so prompts that name one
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
  /(?<![\w-])(?:AKIA|ASIA)[A-Z\d]{16}/u,
  /(?<![\w-])AIza[\w-]{35}/u,
  /(?<![\w-])hf_[A-Za-z\d]{30,}/u,
  /(?<![\w-])npm_[A-Za-z\d]{36}/u,
  // A private key block, and a JSON Web Token.
  /-{5}BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-{5}/u,
  /(?<![\w-])eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/u,
  // Stripe live keys, SendGrid keys and Google OAuth access tokens (#493).
  /(?<![\w-])[rs]k_live_[A-Za-z\d]{20,}/u,
  /(?<![\w-])SG\.[\w-]{16,}\.[\w-]{16,}/u,
  /(?<![\w-])ya29\.[\w-]{20,}/u,
  // A bearer token in an Authorization header, whose scheme takes any case (RFC 9110, 11.1); a
  // digit tells a token from prose such as "bearer authentication/authorization" (#508).
  /\bbearer\s+(?=[\w.~+/-]*\d)[\w.~+/-]{20,}/iu,
  // A URL with a password before the host, as in a database connection string, even after an
  // empty user, as Redis writes it: `redis://:password@host` (#508).
  /\b[a-z][\w+.-]*:\/\/[^\s:/@]*:[^\s/@]+@/iu,
  // A secret in an environment line or a query string: `DATABASE_URL=`, `password=`, `api_key=`.
  // No space around `=`, so code such as `const token = getToken()` stays; `=$VAR` names no value.
  /(?<![\w-])[A-Z\d_]*(?:SECRET|PASSWORD|PASSWD|TOKEN|API_?KEY|PRIVATE_KEY|ACCESS_KEY|DATABASE_URL)[A-Z\d_]*=["']?[^\s"'$]{6,}/u,
  /(?<![\w-])(?:password|passwd|secret|api_?key|access_token|auth_token)=["']?[^\s"'&$]{6,}/iu,
];

/** True when the text holds an API key, a token or a private key. */
export const carriesCredential = (text: string): boolean =>
  CREDENTIAL_SHAPES.some((shape) => shape.test(text));
