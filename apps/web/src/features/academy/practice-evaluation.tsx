// A practice Writing Sample's results on the notebook's page that holds its prompt (docs/adr/0054,
// #406): the text with each Finding under the highlighter and its Correction in pen, the Nota, one
// note per Error, Suggestion and Dica de naturalidade, the corrected version and the Trainer's
// natural version. Hovering or focusing a mark lights its note, and the other way round. Ported
// from Grifando src/components/writing/WritingResults.tsx (74dbb9f) onto its Evaluation
// (docs/adr/0026): the Overall Score and its band replace the four model scores (docs/adr/0002),
// and the natural version comes from the Enrichment (docs/adr/0028).
import type { Evaluation, PracticeOccurrence } from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";

import { MarkedText } from "../../components/notebook/marked-text";
import {
  FindingNote,
  NaturalnessNoteItem,
  SuggestionNote,
  Tag,
} from "../../components/notebook/notes";
import { ScoreLoop } from "../../components/notebook/score";
import { countLabel } from "../progress/series-parts";
import { SECONDARY_BUTTON } from "./exercise-result";
import { BUTTON } from "./treino-notebook";

const SECTION_HEADING = "eyebrow text-pen-green";

/** An Occurrence's example, which the Trainer writes in English. */
const Example = ({ example }: { readonly example: string }) => (
  <p className="text-ink-3 mb-2 text-[13px]">
    Exemplo:{" "}
    <span className="font-serif italic" lang="en">
      {example}
    </span>
  </p>
);

export const PracticeEvaluation = ({
  evaluation,
  naturalVersion,
  nextStep,
  occurrences,
  onWriteAnother,
}: {
  readonly evaluation: Evaluation;
  // How a fluent speaker might phrase the text; null when the Enrichment recorded none.
  readonly naturalVersion: string | null;
  // Extra primary action after the results (e.g. the daily session's review step).
  readonly nextStep?: { readonly label: string; readonly onClick: () => void };
  readonly occurrences: readonly PracticeOccurrence[];
  readonly onWriteAnother: () => void;
}) => {
  const [activeMarkId, setActiveMarkId] = useState<string | null>(null);
  const idPrefix = useId();
  const textHeadingId = useId();
  const correctedHeadingId = useId();
  const naturalHeadingId = useId();
  const { findings, suggestions } = evaluation;
  // The Naturalness Notes have no Finding, so no mark: they come after the Errors' notes.
  const naturalnessNotes = occurrences.filter(
    (occurrence) => occurrence.findingPosition === null
  );

  // A note lights its mark while hovered or focused; leaving it puts out only its own light.
  const lightWhile = (markId: string) => (active: boolean) => {
    setActiveMarkId((current) => {
      if (active) {
        return markId;
      }
      return current === markId ? null : current;
    });
  };

  return (
    <div className="space-y-7">
      <section aria-labelledby={textHeadingId}>
        <div className="border-rule flex items-start justify-between gap-4 border-b pb-2">
          <div>
            <p className="eyebrow">
              {`${countLabel(findings.length, "erro", "erros")} · ${countLabel(suggestions.length, "sugestão", "sugestões")}`}
            </p>
            <h2 className="text-heading-sm text-ink mt-1" id={textHeadingId}>
              Seu texto
            </h2>
          </div>
          <ScoreLoop band={evaluation.band} score={evaluation.score} />
        </div>
        <MarkedText
          activeMarkId={activeMarkId}
          className="text-ink mt-4 text-[19px]"
          findings={findings}
          idPrefix={idPrefix}
          onActiveMarkChange={setActiveMarkId}
          suggestions={suggestions}
          text={evaluation.originalText}
        />
        <p className="text-ink-2 mt-3 text-sm">{evaluation.summary}</p>
      </section>

      {findings.length + suggestions.length + naturalnessNotes.length > 0 ? (
        <ol
          aria-label="Erros e sugestões"
          className="grid list-none gap-y-3 p-0 wrap-anywhere"
        >
          {findings.map((finding, position) => {
            const markId = `finding-${position}`;
            // Clarity and Other take no Mistake Category, so the Enrichment may record none.
            const occurrence = occurrences.find(
              (candidate) => candidate.findingPosition === position
            );
            return (
              <FindingNote
                active={activeMarkId === markId}
                finding={finding}
                id={`${idPrefix}-${markId}`}
                key={markId}
                number={position + 1}
                onActiveChange={lightWhile(markId)}
                tags={
                  occurrence?.l1Transfer === true ? (
                    <Tag>Vem do português</Tag>
                  ) : null
                }
              >
                {occurrence === undefined ? null : (
                  <Example example={occurrence.example} />
                )}
              </FindingNote>
            );
          })}
          {suggestions.map((suggestion, index) => {
            const markId = `suggestion-${index}`;
            return (
              <SuggestionNote
                active={activeMarkId === markId}
                id={`${idPrefix}-${markId}`}
                key={markId}
                onActiveChange={lightWhile(markId)}
                suggestion={suggestion}
              />
            );
          })}
          {naturalnessNotes.map((note) => (
            <NaturalnessNoteItem
              explanation={note.explanation}
              key={note.id}
              natural={note.correctedSpan}
              original={note.originalSpan}
            >
              <Example example={note.example} />
            </NaturalnessNoteItem>
          ))}
        </ol>
      ) : (
        <p className="text-ink-2 text-sm">Nenhum erro neste texto.</p>
      )}

      <section aria-labelledby={correctedHeadingId}>
        <h3 className={SECTION_HEADING} id={correctedHeadingId}>
          Versão corrigida
        </h3>
        <p
          className="prose-serif text-ink-2 mt-2 text-[15.5px] break-words whitespace-pre-wrap"
          lang="en"
        >
          {evaluation.correctedText}
        </p>
      </section>
      {naturalVersion === null ? null : (
        <section aria-labelledby={naturalHeadingId}>
          <h3 className={SECTION_HEADING} id={naturalHeadingId}>
            Versão natural
          </h3>
          <p className="text-ink-3 mt-1 text-[13px]">
            Como um falante fluente diria a mesma ideia: uma opção, não a única
            certa.
          </p>
          <p
            className="prose-serif text-ink-2 mt-2 text-[15.5px] break-words whitespace-pre-wrap"
            lang="en"
          >
            {naturalVersion}
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {nextStep === undefined ? null : (
          <button
            className={`${BUTTON} cursor-pointer`}
            onClick={() => {
              nextStep.onClick();
            }}
            type="button"
          >
            {nextStep.label}
          </button>
        )}
        <button
          className={
            nextStep === undefined
              ? `${BUTTON} cursor-pointer`
              : SECONDARY_BUTTON
          }
          onClick={onWriteAnother}
          type="button"
        >
          Escrever outro texto
        </button>
        <Link
          className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue text-[13px] font-medium underline underline-offset-4 focus-visible:outline-2"
          params={{ evaluationId: evaluation.id }}
          to="/evaluations/$evaluationId"
        >
          Abrir avaliação
        </Link>
      </div>
    </div>
  );
};
