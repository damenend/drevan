import type { ErrorRequestHandler, RequestHandler } from "express";

import { ErrorPage, type RecoveryLink } from "../views/pages/ErrorPage";
import { renderPage, type PageResponse } from "../views/render";

const errorCopy = new Map([
  [400, { title: "Bad request", message: "Check your input and try again." }],
  [
    401,
    {
      title: "Sign-in failed",
      message: "Check your sign-in details and try again.",
    },
  ],
  [
    403,
    {
      title: "Access denied",
      message: "You do not have permission to view this page.",
    },
  ],
  [
    404,
    {
      title: "Page not found",
      message: "The page you requested could not be found.",
    },
  ],
  [
    409,
    {
      title: "Request conflict",
      message: "The request conflicts with existing data.",
    },
  ],
  [
    413,
    {
      title: "Request too large",
      message: "Reduce the size of your submission and try again.",
    },
  ],
  [
    429,
    {
      title: "Too many requests",
      message: "Wait a few minutes, then try again.",
    },
  ],
]);

function resolveRecoveryLink(
  player: PageResponse["locals"]["user"],
  explicit?: RecoveryLink,
): RecoveryLink {
  // Recovery links use GET. During an expedition the guard redirects
  // other gameplay destinations to The Ruins.
  const guarded =
    explicit?.href.startsWith("/game") && explicit.href !== "/game/ruins";
  if (player && player.ruinsTile !== null && (!explicit || guarded)) {
    return { href: "/game/ruins", label: "Return to The Ruins" };
  }
  return (
    explicit ??
    (player
      ? { href: "/game", label: "Return to The Quarters" }
      : { href: "/", label: "Return to the homepage" })
  );
}

/**
 * Renders an error with its HTTP status and player-facing copy. The layout
 * also works when a request fails before the session and navigation load.
 */
export function renderError(
  res: PageResponse,
  status: number,
  details?: {
    title?: string;
    message?: string;
    recoveryLink?: RecoveryLink;
  },
) {
  if (res.locals.user?.expeditionUnsupported) {
    const title = "Your expedition cannot be opened";
    return renderPage(res.status(status), {
      title,
      recovery: true,
      content: (
        <ErrorPage
          title={title}
          status={status}
          message="Drevan has kept your saved expedition unchanged. Log out and contact the maintainer for help. Logging out will leave your expedition in place."
        />
      ),
    });
  }
  const copy =
    errorCopy.get(status) ??
    (status >= 500
      ? {
          title: "Server error",
          message: "Something went wrong. Please try again later.",
        }
      : {
          title: "Request failed",
          message: "Drevan could not process your request.",
        });

  const title = details?.title ?? copy.title;
  return renderPage(res.status(status), {
    title,
    content: (
      <ErrorPage
        status={status}
        title={title}
        message={details?.message ?? copy.message}
        recoveryLink={resolveRecoveryLink(
          res.locals.user,
          details?.recoveryLink,
        )}
      />
    ),
  });
}

export const handleNotFound: RequestHandler = (_req, res) => {
  renderError(res, 404);
};

export const handleRateLimit: RequestHandler = (_req, res) => {
  renderError(res, 429);
};

export const handleError: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    return next(error);
  }

  // Express and its request parsers attach an HTTP status to client errors.
  const reportedStatus =
    typeof error === "object" && error !== null && "status" in error
      ? error.status
      : undefined;
  const status =
    typeof reportedStatus === "number" &&
    Number.isInteger(reportedStatus) &&
    reportedStatus >= 400 &&
    reportedStatus <= 599
      ? reportedStatus
      : 500;

  if (status >= 500) {
    console.error(error);
  }

  renderError(res, status);
};
