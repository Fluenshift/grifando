// Repetir em voz alta (docs/adr/0063, #500), to be built.
export const ShadowingPractice = ({
  sentences,
}: {
  readonly sentences: readonly string[];
}) => <p>{sentences.length}</p>;
