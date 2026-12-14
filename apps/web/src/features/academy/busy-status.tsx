// A calm status line for slow Trainer calls. Ported from Grifando
// src/components/feedback/AnalyzingStatus.tsx (74dbb9f).
import { cn } from "@grifando/ui/utils";
import { useEffect, useState } from "react";

// Practice writing's steps, in Portuguese with its screen (docs/adr/0048, #406).
export const WRITING_STEPS = [
  "Lendo seu texto…",
  "Marcando os erros…",
  "Escrevendo as explicações…",
  "Quase lá: textos longos levam até um minuto",
];

// The interview's steps, in Portuguese with its screen (docs/adr/0048, #406).
export const INTERVIEW_STEPS = [
  "Lendo sua resposta…",
  "Marcando os erros…",
  "Pensando na próxima pergunta…",
  "Quase lá: respostas longas levam até um minuto",
];

// The Exercise's steps, in Portuguese with its screen (docs/adr/0048).
export const EXERCISE_STEPS = [
  "Lendo seus erros…",
  "Escolhendo o que treinar…",
  "Escrevendo os exercícios…",
  "Quase lá: pode levar até um minuto",
];

export const EXPLAIN_STEPS = [
  "Lendo sua resposta…",
  "Escrevendo a explicação…",
  "Quase lá: pode levar um momento",
];

const STEP_SECONDS = 6;

// Small ring for inside a busy button. Rotates only when motion is allowed.
export const ButtonSpinner = () => (
  <span aria-hidden="true" className="spinner" />
);

// Rotates through honest steps and shows elapsed seconds. Mount it only while a request is in
// flight (the timer starts on mount). Announced politely; the spinner is decorative.
export const BusyStatus = ({
  className,
  steps,
}: {
  readonly className?: string;
  readonly steps: readonly string[];
}) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const step =
    steps[Math.min(Math.floor(elapsed / STEP_SECONDS), steps.length - 1)];

  return (
    <output
      aria-live="polite"
      className={cn(
        "text-muted-foreground flex items-center gap-3 text-sm",
        className
      )}
    >
      <ButtonSpinner />
      <span className="fade-in" key={step}>
        {step}
      </span>
      <span
        aria-hidden="true"
        className="text-smoke font-mono text-xs tabular-nums"
      >
        {elapsed}s
      </span>
    </output>
  );
};
