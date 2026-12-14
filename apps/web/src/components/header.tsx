// The application shell's header in Caderno grifado (docs/adr/0054): the wordmark under the
// highlighter and the navigation in Portuguese (docs/adr/0048). Configurações opens the
// profile's settings page, Setup & privacy locally and the key settings when hosted, until one
// settings area replaces them (docs/adr/0046, #407); the hosted profile keeps its privacy page
// beside it until then (docs/adr/0036). Under 768 px the header takes H's two rows: the wordmark
// with the profile's links at its right, then the product's links in one row (#417).
import type { DeployProfile } from "@grifando/contract";
import { Link, useLocation, useRouteContext } from "@tanstack/react-router";

const PRODUCT_LINKS = [
  { exact: true, label: "Escrever", to: "/" },
  { exact: false, label: "Histórico", to: "/evaluations" },
  { exact: true, label: "Progresso", to: "/progress" },
  { exact: false, label: "Treino", to: "/academy" },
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

const LOCAL_LINKS = [
  { exact: true, label: "Configurações", to: "/setup" },
] as const;

const HOSTED_LINKS = [
  { exact: true, label: "Configurações", to: "/settings" },
  { exact: true, label: "Privacidade", to: "/privacy" },
] as const;

const profileLinksOf = (deployProfile: DeployProfile) =>
  deployProfile === "hosted" ? HOSTED_LINKS : LOCAL_LINKS;

// The current page's link is underlined in the red pen; the others take the highlighter on hover.
const LINK_CLASS =
  "text-ink-2 hover:border-highlighter hover:text-ink data-[status=active]:border-pen data-[status=active]:text-ink border-b-2 border-transparent py-1 whitespace-nowrap no-underline data-[status=active]:font-semibold";

const Header = () => {
  const profileLinks = profileLinksOf(
    useRouteContext({
      from: "__root__",
      select: (context) => context.deployProfile,
    })
  );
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
        {PRODUCT_LINKS.map(({ exact, label, to }) => (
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
        <span className="flex items-center gap-x-4 max-md:absolute max-md:top-5 max-md:h-[27px] max-md:text-[13.5px] max-sm:right-4 sm:max-md:right-8 md:ml-auto md:gap-x-6">
          {profileLinks.map(({ exact, label, to }) => (
            <Link
              activeOptions={{ exact }}
              className={LINK_CLASS}
              key={to}
              to={to}
            >
              {label}
            </Link>
          ))}
        </span>
      </nav>
    </header>
  );
};

export default Header;
