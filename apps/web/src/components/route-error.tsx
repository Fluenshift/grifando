// A screen whose loader failed, inside the shell (#435): the router's default error component, so
// the header stays and the page says in Portuguese that it did not open (docs/adr/0048), with
// Tentar de novo, which runs the loaders again, and the way to Escrever. A failed Academy request
// reads its known reason; nothing shows a raw error or a stack.
import type { ErrorComponentProps } from "@tanstack/react-router";
import { Link, useRouter } from "@tanstack/react-router";
import { useId } from "react";

import { academyFailureMessage } from "../features/academy/academy-failure";
import { BUTTON } from "../features/academy/treino-notebook";
import { Page } from "./notebook/spread";

const GENERIC_FAILURE =
  "Algo deu errado ao carregar a página. Tente de novo em um instante.";

export const RouteError = ({ error }: ErrorComponentProps) => {
  const router = useRouter();
  const headingId = useId();

  return (
    <main className="mx-auto w-full max-w-[1760px] px-4 py-6 min-[1100px]:px-7">
      <Page aria-labelledby={headingId} side="left">
        <h1 className="text-heading text-ink" id={headingId}>
          Não foi possível abrir esta página
        </h1>
        <p className="text-ink-2 mt-2 max-w-[60ch] text-[15px]">
          {academyFailureMessage(error, GENERIC_FAILURE)}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            className={BUTTON}
            onClick={() => {
              void router.invalidate();
            }}
            type="button"
          >
            Tentar de novo
          </button>
          <Link
            className="text-ink-2 hover:text-ink focus-visible:outline-pen-blue text-[13px] font-semibold underline underline-offset-4 focus-visible:outline-2"
            to="/"
          >
            Ir para Escrever
          </Link>
        </div>
      </Page>
    </main>
  );
};
