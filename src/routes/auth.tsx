import { Router, type Request } from "express";
import { rateLimit } from "express-rate-limit";
import { db } from "../db";
import { inventory, items, users } from "../db/schema";
import { starterSupplies } from "../db/starter-supplies";
import { eq, inArray, sql } from "drizzle-orm";
import argon2 from "argon2";
import { handleRateLimit, renderError } from "../middleware/errors";
import { AuthPage, type AuthPageProps } from "../views/pages/auth/AuthPage";
import type { SignupErrorField } from "../views/pages/auth/SignupForm";
import { renderPage, type PageResponse } from "../views/render";

const router = Router();
// Match the browser's email field syntax for direct form submissions as well.
const emailPattern =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const playerNamePattern = /^[A-Za-z0-9_-][A-Za-z0-9 _-]{1,22}[A-Za-z0-9_-]$/;

/** Starts a fresh session and saves it before redirecting to the game. */
async function signIn(req: Request, userId: number) {
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });

  req.session.userId = userId;
  await new Promise<void>((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

export function renderAuthPage(res: PageResponse, props: AuthPageProps) {
  const registering = props.mode === "register";
  return renderPage(res, {
    title: registering ? "Create an account" : "Log in",
    content: <AuthPage {...props} />,
    registering,
    script: registering ? "/js/signup.js" : undefined,
  });
}

// Count attempts before looking up the account or verifying the password.
const limitLogin = rateLimit({
  windowMs: 5 * 60_000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: handleRateLimit,
});

router.post("/login", limitLogin, async (req, res) => {
  const { email, password } = req.body ?? {};

  /** Restores the submitted email so the player can correct their credentials. */
  const renderLoginError = (status: number, message: string) =>
    renderAuthPage(res.status(status), {
      mode: "login",
      error: { message },
      email: typeof email === "string" ? email : "",
    });

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return renderLoginError(400, "Email and password are required.");
  }

  const user = db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      ruinsTile: users.ruinsTile,
    })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .get();

  if (!user) {
    return renderLoginError(401, "Invalid email or password.");
  }

  const passwordMatches = await argon2.verify(user.passwordHash, password);

  if (!passwordMatches) {
    return renderLoginError(401, "Invalid email or password.");
  }

  await signIn(req, user.id);

  return res.redirect(user.ruinsTile === null ? "/game" : "/game/ruins");
});

// Signup
router.post("/signup", async (req, res) => {
  const {
    name,
    email,
    password,
    passwordConfirmation,
    avatarModel = "male",
  } = req.body ?? {};

  /**
   * Restores the submitted name, email, and valid avatar choice. The optional
   * field identifies the control that receives the feedback.
   */
  const renderSignupError = (
    status: number,
    message: string,
    field?: SignupErrorField,
  ) =>
    renderAuthPage(res.status(status), {
      mode: "register",
      error: { message, field },
      values: {
        name: typeof name === "string" ? name : "",
        email: typeof email === "string" ? email : "",
        avatarModel: avatarModel === "female" ? "female" : "male",
      },
    });

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return renderSignupError(400, "Check your account details and try again.");
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
    return renderSignupError(400, "Enter a valid email address.", "email");
  }

  if (passwordConfirmation !== password) {
    return renderSignupError(
      400,
      "Passwords must match.",
      "passwordConfirmation",
    );
  }

  if (typeof name !== "string" || !playerNamePattern.test(name)) {
    return renderSignupError(
      400,
      "Enter a player name that follows the rules below.",
      "name",
    );
  }

  if (avatarModel !== "male" && avatarModel !== "female") {
    return renderSignupError(400, "Choose an avatar model.", "avatarModel");
  }

  const passwordHash = await argon2.hash(password);
  // Save the account and its starter supplies together.
  const signup = db.transaction(
    (tx) => {
      const catalog = tx
        .select({ id: items.id, name: items.name })
        .from(items)
        .where(
          inArray(
            items.name,
            starterSupplies.map(({ name }) => name),
          ),
        )
        .all();
      const itemIds = new Map(catalog.map(({ name, id }) => [name, id]));
      const supplies = starterSupplies.flatMap(({ name, quantity }) => {
        const itemId = itemIds.get(name);
        return itemId === undefined ? [] : [{ itemId, quantity }];
      });
      if (supplies.length !== starterSupplies.length) {
        return { status: "catalog-unavailable" } as const;
      }

      const player = tx
        .insert(users)
        .values({
          name,
          avatarModel,
          email: normalizedEmail,
          passwordHash,
        })
        .onConflictDoNothing()
        .returning({ id: users.id })
        .get();
      if (!player) return { status: "conflict" } as const;

      tx.insert(inventory)
        .values(supplies.map((item) => ({ ...item, userId: player.id })))
        .run();
      return { status: "created", id: player.id } as const;
    },
    { behavior: "immediate" },
  );

  if (signup.status === "catalog-unavailable") {
    return renderError(res, 503, {
      message: "Signup is temporarily unavailable. Please try again later.",
      recoveryLink: {
        href: "/?view=register",
        label: "Return to account creation",
      },
    });
  }

  if (signup.status === "conflict") {
    const nameTaken = db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.name}) = lower(${name})`)
      .get();

    return nameTaken
      ? renderSignupError(409, "That player name is already taken.", "name")
      : renderSignupError(409, "That email is already registered.", "email");
  }

  await signIn(req, signup.id);

  return res.redirect("/game");
});

// Logout
router.post("/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie("connect.sid");

    return res.redirect("/");
  });
});

export default router;
