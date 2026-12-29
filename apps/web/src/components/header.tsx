// The application shell's header in Caderno grifado (docs/adr/0054): the wordmark under the
// highlighter and the navigation in Portuguese (docs/adr/0048). Configurações opens the one
// settings area in both Deploy Profiles: the AI key or the server's models, and the privacy page
// (docs/adr/0046, decision 3.1, #407). The local profile adds Coletados after Escrever, its
// Captured Prompts (docs/adr/0056, #450). Under 768 px the header takes H's two rows: the wordmark
// with Configurações at its right, then the product's links in one row (#417).
import { Link, useLocation, useRouteContext } from "@tanstack/react-router";

const WRITING_DESK_LINK = { exact: true, label: "Escrever", to: "/" } as const;

const OTHER_LINKS = [
  { exact: false, label: "Histórico", to: "/evaluations" },
  { exact: true, label: "Progresso", to: "/progress" },
  { exact: false, label: "Treino", to: "/academy" },
] as const;

const HOSTED_LINKS = [WRITING_DESK_LINK, ...OTHER_LINKS] as const;

const LOCAL_LINKS = [
  WRITING_DESK_LINK,
  { exact: true, label: "Coletados", to: "/captured" },
  ...OTHER_LINKS,
] as const;

// The Treino home and every screen it opens: each marks Treino as the current page (#417).
const TREINO_PATHS = [
  "/academy",
  "/today",
  "/exercises",
  "/write",
  "/mistakes",
  "/explain-code",
  "/technical",
  "/interview",
  "/leitura",
  "/shadowing",
  "/speaking",
] as const;

const isTreinoPath = (pathname: string): boolean =>
  TREINO_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

// The attributes Link sets on the current page's link, which the Treino link sets itself on the
// Treino's other screens.
const CURRENT_PAGE = {
  "aria-current": "page",
  "data-status": "active",
} as const;

// The current page's link is underlined in the red pen; the others take the highlighter on hover.
const LINK_CLASS =
  "text-ink-2 hover:border-highlighter hover:text-ink data-[status=active]:border-pen data-[status=active]:text-ink border-b-2 border-transparent py-1 whitespace-nowrap no-underline data-[status=active]:font-semibold";

const Header = () => {
  const productLinks = useRouteContext({
    from: "__root__",
    select: (context) =>
      context.deployProfile === "local" ? LOCAL_LINKS : HOSTED_LINKS,
  });
  const onTreino = useLocation({
    select: (location) => isTreinoPath(location.pathname),
  });

  return (
    <header className="relative mx-auto flex w-full max-w-[1760px] flex-wrap items-center gap-x-10 gap-y-3 px-4 pt-5 pb-4 sm:px-8 lg:px-14">
      <Link
        className="font-display text-ink text-[27px] leading-none font-bold tracking-[-0.02em] italic no-underline"
        to="/"
      >
        <span className="highlighter-stroke px-[5px]">Grifando</span>
      </Link>
      <nav
        aria-label="Navegação principal"
        className="flex grow basis-full flex-wrap items-center gap-x-5 gap-y-2 text-[14.5px] md:basis-0 md:gap-x-6"
      >
        {productLinks.map(({ exact, label, to }) => (
          <Link
            activeOptions={{ exact }}
            className={LINK_CLASS}
            key={to}
            to={to}
            {...(to === "/academy" && onTreino ? CURRENT_PAGE : {})}
          >
            {label}
          </Link>
        ))}
        {/* On a phone, beside the wordmark: as tall as it, from the header's top padding. */}
        <span className="flex items-center max-md:absolute max-md:top-5 max-md:h-[27px] max-md:text-[13.5px] max-sm:right-4 sm:max-md:right-8 md:ml-auto">
          <Link
            activeOptions={{ exact: true }}
            className={LINK_CLASS}
            to="/settings"
          >
            Configurações
          </Link>
        </span>
      </nav>
    </header>
  );
};

export default Header;
