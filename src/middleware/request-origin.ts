import type { RequestHandler } from "express";
import { renderError } from "./errors";

/** Checks the browser's origin before any state-changing handler runs. */
export const requireSameOrigin: RequestHandler = (req, res, next) => {
  if (
    req.method === "GET" ||
    req.method === "HEAD" ||
    req.method === "OPTIONS"
  ) {
    return next();
  }

  const expected = `${req.protocol}://${req.get("host")}`;
  const origin = req.get("origin");
  const referer = req.get("referer");
  const fromSameOrigin =
    origin !== undefined
      ? origin === expected
      : URL.parse(referer ?? "")?.origin === expected;
  if (
    (req.app.get("env") === "production" && !req.secure) ||
    req.get("sec-fetch-site") === "cross-site" ||
    !fromSameOrigin
  ) {
    return renderError(res, 403, {
      message: "Open Drevan and submit the form again from there.",
    });
  }
  next();
};
