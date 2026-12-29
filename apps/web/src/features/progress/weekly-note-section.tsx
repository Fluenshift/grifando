// "Sua semana" on Progresso (#501): what fell, what rose and the way to practise it, or that there
// are too few texts to say. It reads the last 14 days whatever period and Text Kind the page shows.
import { mistakeCategoriesOf } from "@grifando/contract";
import type { ProgressSeries } from "@grifando/contract";
import { Link } from "@tanstack/react-router";
import { useId } from "react";

import { ERROR_CATEGORY_WORDS } from "../../words";
import { countLabel, formatRate } from "./series-parts";
import { weeklyNote } from "./weekly-note";
import type { WeekChange, WeeklyNote } from "./weekly-note";

const rates = ({ after, before }: WeekChange) =>
  `de ${formatRate(before)} para ${formatRate(after)} erros por 100 palavras`;

const NoteText = ({ note }: { readonly note: WeeklyNote }) => {
  if (note.kind === "few") {
    return (
      <p>
        {`Ainda não dá para comparar: ${countLabel(note.thisWeek, "avaliação", "avaliações")} nos últimos 7 dias e ${note.weekBefore} nos 7 anteriores. São precisas pelo menos 2 em cada semana.`}
      </p>
    );
  }
  const { dropped, rose } = note;
  if (dropped === null && rose === null) {
    return <p>Seus erros ficaram iguais aos da semana anterior.</p>;
  }
  return (
    <>
      {dropped === null ? null : (
        <p>
          O que mais caiu: <b>{ERROR_CATEGORY_WORDS[dropped.category]}</b>,{" "}
          {rates(dropped)}.
        </p>
      )}
      {rose === null ? (
        <p>Nenhum tipo de erro subiu.</p>
      ) : (
        <p>
          O que mais subiu: <b>{ERROR_CATEGORY_WORDS[rose.category]}</b>,{" "}
          {rates(rose)}.{" "}
          {mistakeCategoriesOf(rose.category).length === 0 ? null : (
            <Link
              className="text-pen font-sans text-[13px] font-semibold whitespace-nowrap underline underline-offset-3"
              search={{ category: rose.category }}
              to="/exercises"
            >
              Treinar isto
            </Link>
          )}
        </p>
      )}
    </>
  );
};

export const WeeklyNoteSection = ({
  days,
}: {
  readonly days: ProgressSeries;
}) => {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="border-rule bg-paper-2 mt-6 rounded-sm border p-5"
    >
      <h2 className="text-heading-sm" id={headingId}>
        Sua semana
      </h2>
      <p className="text-ink-3 mt-1 text-sm">
        Os últimos 7 dias ao lado dos 7 anteriores, em todos os tipos de texto.
      </p>
      <div className="prose-serif mt-3 grid gap-1.5 text-[17px]">
        <NoteText note={weeklyNote(days)} />
      </div>
    </section>
  );
};
