// The language of a Captured Prompt (docs/adr/0056): a count of the function words only one of
// English and Portuguese uses. Ported from the import script of the private real-prompt dataset
// (#419), which measured it on the prompts Jhefferson typed into Claude Code. Words both
// languages share, or that one uses as another word ("a", "as", "do", "no", "me", "for", "use",
// "data"), are on neither list. Isomorphic.
import type { PromptLanguage } from "@grifando/contract";

const ENGLISH: ReadonlySet<string> = new Set(
  `the and to of is it that you this with on are be not have i we can what should would
  if there but or all does my your how why about from will just it's i'm don't make want
  need then also because when which more some any these those them they was were has had
  been an at by in yes its our us let let's please could into than only other each like
  get after before where who here now same still did doesn't isn't can't won't i've
  i'd you're we're they're there's what's`
    .trim()
    .split(/\s+/u)
);

const PORTUGUESE: ReadonlySet<string> = new Set(
  `que não nao de para pra com uma um é isso isto esse essa este por mais mas como
  quando também tambem ele ela eu você voce vc seu sua meu minha os das dos na nas nos ao
  aos à foi ser ter tem está estou fazer faz faça pode posso vai vou aqui ali então entao
  porque pq já ja só sim agora ainda depois antes sobre tudo todo toda coisa acho quero
  preciso ver nesse nessa desse dessa deve tá né ne e ou mesmo mesma onde quem qual tipo
  cada até ate muito pouco vamos fica ficar seja são sao essas esses estes estas`
    .trim()
    .split(/\s+/u)
);

const WORD = /[A-Za-zÀ-ÿ']+/gu;

// Below two function words a text tells no language; from four in five it is that language,
// compared in whole numbers so that one in five is exactly a fifth.
const LEAST_FUNCTION_WORDS = 2;
const PARTS = 5;
const CLEAR_PARTS = 4;

export const promptLanguage = (text: string): PromptLanguage => {
  const words = Array.from(text.matchAll(WORD), ([word]) => word.toLowerCase());
  const english = words.filter((word) => ENGLISH.has(word)).length;
  const portuguese = words.filter((word) => PORTUGUESE.has(word)).length;
  const total = english + portuguese;
  if (total < LEAST_FUNCTION_WORDS) {
    return "unknown";
  }
  if (english * PARTS >= total * CLEAR_PARTS) {
    return "en";
  }
  return portuguese * PARTS >= total * CLEAR_PARTS ? "pt" : "mixed";
};
