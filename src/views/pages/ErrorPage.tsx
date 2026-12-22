import { Notification } from "../components/Notification";
export type RecoveryLink = {
  href:
    | "/"
    | "/game"
    | "/game?view=equipment#equipped"
    | "/game?view=inventory#inventory-heading"
    | "/game/users"
    | "/?view=register";
  label: string;
};

export function ErrorPage({
  status,
  title,
  message,
  recoveryLink,
  signedIn,
}: {
  status: number;
  title: string;
  message: string;
  recoveryLink?: RecoveryLink;
  signedIn: boolean;
}) {
  const link =
    recoveryLink ??
    (signedIn
      ? { href: "/game", label: "Return to The Quarters" }
      : { href: "/", label: "Return to the homepage" });

  return (
    <section aria-labelledby="error-heading">
      <h1
        id="error-heading"
        tabIndex={-1}
        data-result-focus=""
        aria-describedby="error-message"
      >
        {status} · {title}
      </h1>
      <Notification id="error-message" variant="error">
        {message}
      </Notification>
      <p>
        <a href={link.href}>{link.label}</a>
      </p>
    </section>
  );
}
