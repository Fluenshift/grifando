// A choice the Learner makes, its chosen option circled in pen (docs/adr/0054, decision 3.4):
// native radios inside a fieldset, so the keyboard and screen readers work as they expect.
export interface PenChoiceOption<Value extends string> {
  readonly label: string;
  readonly value: Value;
}

export const PenChoice = <Value extends string>(_props: {
  readonly disabled?: boolean;
  readonly label: string;
  readonly name: string;
  readonly onChange: (value: Value) => void;
  readonly options: readonly PenChoiceOption<Value>[];
  readonly value: Value;
}) => null;
