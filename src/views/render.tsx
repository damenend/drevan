import type { Response } from "express";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AuthenticatedPlayer } from "../middleware/auth";
import { MainLayout, type PageScript } from "./layouts/MainLayout";

export type PageResponse = Response<
  unknown,
  {
    user?: Pick<
      AuthenticatedPlayer,
      "ruinsTile" | "expeditionUnsupported"
    > | null;
    currentPath?: string;
  }
>;

/** Sends a complete HTML document with the status already selected by the caller. */
export function renderPage(
  res: PageResponse,
  options: {
    title: string;
    content: ReactElement;
    script?: PageScript;
    registering?: boolean;
    recovery?: boolean;
  },
) {
  // Errors can arrive before the session and path middleware have run.
  const context = {
    player: res.locals.user,
    currentPath: res.locals.currentPath,
    registering: options.registering,
    recovery: options.recovery,
  };
  const html = renderToStaticMarkup(
    <MainLayout
      title={options.title}
      context={context}
      script={options.script}
      year={new Date().getFullYear()}
    >
      {options.content}
    </MainLayout>,
  );
  return res.type("html").send(`<!doctype html>${html}`);
}
