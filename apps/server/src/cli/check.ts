// `grifando check FILE` (docs/adr/0064, #498), to be built.
import type { Writable } from "node:stream";

export const checkPrompt = ({
  file,
  stdout,
}: {
  readonly file: string;
  readonly stdout: Writable;
  readonly url: string;
  readonly waitForEnter: () => Promise<void>;
}): Promise<number> => {
  stdout.write(file);
  return Promise.resolve(1);
};
