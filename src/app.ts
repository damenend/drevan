import express from "express";
import path from "path";
import expressLayouts from "express-ejs-layouts";
import session from "express-session";
import { getRuntimeConfig } from "./config/runtime";
import { SqliteSessionStore, SESSION_MAX_AGE } from "./db/session-store";
import { verifyGameSchema } from "./db";
import { loadUser } from "./middleware/auth";
import { requireSameOrigin } from "./middleware/request-origin";
import { handleError, handleNotFound } from "./middleware/errors";
import indexRouter from "./routes/index";
import { formatNumber } from "./utils/format-number";
import { formatPlayerName } from "./utils/format-player-name";
import { formatBattleModifiers } from "./presentation/battle";
import { formatCharacterClass } from "./presentation/characters";

export const app = express();
const config = getRuntimeConfig();

if (config.production) {
  // Serve is the adjacent loopback HTTPS proxy. Ignore all other hops.
  app.set(
    "trust proxy",
    (address: string, hop: number) => hop === 0 && address === config.host,
  );
  verifyGameSchema();
}

function openSessionStore() {
  if (!config.sessionPath) return undefined;
  try {
    return new SqliteSessionStore(config.sessionPath);
  } catch (cause) {
    throw new Error(
      "Could not initialize SESSION_DB_PATH. Check the private directory and SQLite file permissions.",
      { cause },
    );
  }
}

const store = openSessionStore();
app.locals.adminEnabled = config.adminEnabled;
app.disable("x-powered-by");

// View engine configuration
app.set("view engine", "ejs");
app.locals.formatNumber = formatNumber;
app.locals.formatPlayerName = formatPlayerName;
app.locals.formatBattleModifiers = formatBattleModifiers;
app.locals.formatCharacterClass = formatCharacterClass;
app.set("views", path.join(__dirname, "../src/views"));

// Layout configuration
app.use(expressLayouts);
app.set("layout", "layouts/main");

// Middleware
app.use(express.static(path.join(__dirname, "../public")));
app.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(requireSameOrigin);
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: config.sessionSecret,
    store,
    rolling: Boolean(store),
    cookie: {
      httpOnly: true,
      secure: config.production,
      sameSite: "lax",
      ...(store && { maxAge: SESSION_MAX_AGE }),
    },
    resave: false,
    saveUninitialized: false,
  }),
);

// Load the currently authenticated user
app.use(loadUser);
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

// Routes
app.use("/", indexRouter);
app.use(handleNotFound);
app.use(handleError);

if (require.main === module) {
  const server = app.listen(config.port, config.host, (error) => {
    if (error) throw error;

    const address = config.host === "::1" ? "[::1]" : config.host;
    console.log(`Server running at http://${address}:${config.port}`);
  });
  if (store) server.once("close", () => store.close());
}
