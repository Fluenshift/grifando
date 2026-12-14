// The Evaluation page in Caderno grifado (docs/adr/0054, #414): the Writing Desk's notebook without
// its strip, the Learner's text with each Finding under the highlighter on the left page and the
// corrections on the right, so a phone stacks the Errors before the corrected version. Above it, the
// way back to History and Apagar; under it, the nearby Evaluations. In Portuguese (docs/adr/0048).
// Ported from PE apps/web/src/routes/evaluations.$evaluationId.tsx (5e831bb).
import type { EvaluationSummary } from "@grifando/contract";
import { Button, buttonVariants } from "@grifando/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@grifando/ui/components/dialog";
import { Link, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useId, useState } from "react";
import { toast } from "sonner";

import { EvaluationNotebook } from "../features/evaluations/evaluation-notebook";
import { PROFICIENCY_BAND_WORDS } from "../words";

const formatEvaluationDate = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(value));

const routeApi = getRouteApi("/evaluations/$evaluationId");

const MAIN = "mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7";

const BackToHistory = () => (
  <Link
    className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue text-[13px] font-medium underline underline-offset-4 focus-visible:outline-2"
    to="/evaluations"
  >
    Voltar ao histórico
  </Link>
);

// Apagar asks first, says what goes, and keeps the Evaluation when the deletion fails.
const DeleteEvaluation = ({
  evaluatedAt,
  evaluationId,
}: {
  readonly evaluatedAt: string;
  readonly evaluationId: string;
}) => {
  const { evaluationClient } = routeApi.useRouteContext();
  const navigate = routeApi.useNavigate();
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setFailed(false);
    setDeleting(true);
    try {
      await evaluationClient.deleteEvaluation(evaluationId);
    } catch {
      setFailed(true);
      setDeleting(false);
      return;
    }
    toast.success("Avaliação apagada.");
    await navigate({ to: "/evaluations" });
  };

  let confirmLabel = failed ? "Tentar de novo" : "Apagar para sempre";
  if (deleting) {
    confirmLabel = "Apagando…";
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          setFailed(false);
        }
      }}
    >
      <DialogTrigger
        className={buttonVariants({
          className: "rounded-lg",
          variant: "outline",
        })}
      >
        Apagar avaliação
      </DialogTrigger>
      <DialogContent>
        <div className="space-y-2">
          <DialogTitle>Apagar esta avaliação?</DialogTitle>
          <DialogDescription className="space-y-2">
            <span className="block">
              Avaliação de {formatEvaluationDate(evaluatedAt)}.
            </span>
            <span className="block">
              Apaga o texto e as correções dele, para sempre.
            </span>
            <span className="block">O Progresso se atualiza.</span>
          </DialogDescription>
        </div>
        {failed ? (
          <div
            className="border-destructive/30 bg-destructive/5 rounded-lg border p-4 text-sm"
            role="alert"
          >
            <p className="font-medium">
              Não foi possível apagar a avaliação. Ela continua guardada.
            </p>
            <p className="text-muted-foreground mt-1">
              Tente de novo ou cancele.
            </p>
          </div>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <DialogClose
            className={buttonVariants({
              className: "rounded-lg",
              variant: "outline",
            })}
            disabled={deleting}
          >
            Cancelar
          </DialogClose>
          <Button
            className="rounded-lg"
            disabled={deleting}
            onClick={handleDelete}
            type="button"
            variant="destructive"
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// The other Evaluations nearest in History, newest first: each one's day, summary and Nota.
const NearbyEvaluations = ({
  evaluations,
}: {
  readonly evaluations: readonly EvaluationSummary[];
}) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-8">
      <h2 className="eyebrow" id={headingId}>
        Avaliações próximas
      </h2>
      {evaluations.length === 0 ? (
        <p className="text-ink-3 mt-2 text-sm">Nenhuma outra avaliação.</p>
      ) : (
        <ol className="mt-2 grid list-none gap-x-6 p-0 min-[1100px]:grid-cols-5">
          {evaluations.map((nearby) => (
            <li className="border-ruled-line border-b" key={nearby.id}>
              <Link
                className="hover:bg-highlighter/15 focus-visible:ring-ring block px-2 py-3 no-underline outline-none focus-visible:ring-2"
                params={{ evaluationId: nearby.id }}
                to="/evaluations/$evaluationId"
              >
                <time
                  className="text-ink-3 block text-xs"
                  dateTime={nearby.evaluatedAt}
                >
                  {formatEvaluationDate(nearby.evaluatedAt)}
                </time>
                <span className="text-ink mt-1 line-clamp-2 block text-[14.5px] leading-6 font-medium break-words">
                  {nearby.summary}
                </span>
                <span className="text-ink-3 mt-1 block text-xs">
                  Nota {nearby.score} · {PROFICIENCY_BAND_WORDS[nearby.band]}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

const EvaluationPage = () => {
  const { evaluation, recentEvaluations } = routeApi.useLoaderData();

  if (evaluation === null) {
    return (
      <main className={MAIN}>
        <BackToHistory />
        <h1 className="text-heading text-ink mt-2">Avaliação não encontrada</h1>
        <p className="text-ink-3 mt-2 text-sm">
          Ela não existe mais, ou o endereço está errado.
        </p>
      </main>
    );
  }

  return (
    <main className={MAIN}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <BackToHistory />
          <h1 className="text-heading text-ink mt-1">Avaliação</h1>
        </div>
        <DeleteEvaluation
          evaluatedAt={evaluation.evaluatedAt}
          evaluationId={evaluation.id}
        />
      </div>
      <EvaluationNotebook evaluation={evaluation} idPrefix="evaluation" />
      <NearbyEvaluations evaluations={recentEvaluations} />
    </main>
  );
};

export const Route = createFileRoute("/evaluations/$evaluationId")({
  component: EvaluationPage,
  loader: async ({ context, params }) => {
    const [evaluation, evaluations] = await Promise.all([
      context.evaluationClient.getEvaluation(params.evaluationId),
      context.evaluationClient.listEvaluations(),
    ]);

    return {
      evaluation,
      recentEvaluations: evaluations
        .filter((candidate) => candidate.id !== params.evaluationId)
        .slice(0, 5),
    };
  },
});
