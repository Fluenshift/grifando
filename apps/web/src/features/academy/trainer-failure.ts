// The Portuguese words for a failed Trainer request (docs/adr/0048). The server writes its
// messages in English (apps/server/src/academy/trainer/credentials.ts), so a screen in Portuguese
// reads the failure's status and code instead, and keeps its own words for anything else.

/** What a screen in Portuguese says for a failed Trainer request, or its own `fallback`. */
export const trainerFailureMessage = (
  _error: unknown,
  _fallback: string
): string => "";
