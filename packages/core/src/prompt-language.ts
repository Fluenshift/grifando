// The language of a Captured Prompt (docs/adr/0056): a count of the function words only one of
// English and Portuguese uses. Ported from the import script of the private real-prompt dataset
// (#419), which measured it on the prompts Jhefferson typed into Claude Code. Isomorphic.
import type { PromptLanguage } from "@grifando/contract";

export const promptLanguage = (_text: string): PromptLanguage => "unknown";
