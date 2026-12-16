import type { ReactNode } from "react";
import type { AuthenticatedPlayer } from "../../middleware/auth";

type NavigationContext = {
  player?: Pick<AuthenticatedPlayer, "ruinsTile"> | null;
  currentPath?: string;
  adminEnabled: boolean;
  registering?: boolean;
};

export type PageScript =
  "/js/ruins-map.js" | "/js/store.js" | "/js/signup.js" | "/js/driftwater.js";

function Navigation({
  player,
  currentPath,
  adminEnabled,
  registering,
}: NavigationContext) {
  const current = (path: string) => (path === currentPath ? "page" : undefined);
  return (
    <nav className="link-nav link-nav--site" aria-label="Main navigation">
      {player ? (
        <>
          {player.ruinsTile !== null ? (
            <a href="/game/ruins" aria-current={current("/game/ruins")}>
              The Ruins
            </a>
          ) : (
            <>
              <a href="/game" aria-current={current("/game")}>
                The Quarters
              </a>
              <a href="/game/nexaris" aria-current={current("/game/nexaris")}>
                Nexaris
              </a>
              {adminEnabled && (
                <a href="/game/admin" aria-current={current("/game/admin")}>
                  Admin
                </a>
              )}
            </>
          )}
          <form action="/logout" method="POST">
            <button className="button--link" type="submit">
              Log out
            </button>
          </form>
        </>
      ) : (
        <a href="/" aria-current={registering ? undefined : current("/")}>
          Home
        </a>
      )}
    </nav>
  );
}

export function MainLayout({
  title,
  context,
  script,
  children,
  year,
}: {
  title: string;
  context: NavigationContext;
  script?: PageScript;
  children: ReactNode;
  year: number;
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta
          name="description"
          content="Drevan is a text-driven science-fantasy RPG. Train, trade, and explore the remnants of the old world."
        />
        <title>{title ? `${title} | Drevan` : "Drevan"}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;400;500;600;700&family=Roboto:ital,wght@0,100..900;1,100..900&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/css/main.css" />
        <script type="module" src="/js/page-accessibility.js" />
        {script && <script type="module" src={script} />}
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <header
          className={
            context.player
              ? "site-header site-header--authenticated"
              : "site-header"
          }
        >
          <div className="container">
            <p className="site-wordmark">Drevan</p>
            {!context.player && (
              <p className="site-tagline">
                The old world is gone. The unknown awaits.
              </p>
            )}
            <Navigation {...context} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <div className="container">{children}</div>
        </main>
        <footer className="site-footer">
          <div className="container">
            <small>© {year} Drevan</small>
          </div>
        </footer>
      </body>
    </html>
  );
}
