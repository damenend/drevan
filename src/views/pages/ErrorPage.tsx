import { LogoutForm } from "../components/LogoutForm";
import { Notification } from "../components/Notification";
export type RecoveryLink = {
  href:
    | "/"
    | "/game"
    | `/game/store?order=${string}`
    | `/game/store/manual?order=${string}`
    | `/game/store/bulk?order=${string}`
    | "/game?view=equipment#equipped"
    | "/game?view=inventory#inventory-heading"
    | "/game/ruins"
    | "/game/users"
    | "/?view=register";
  label: string;
};

export function ErrorPage({
  status,
  title,
  message,
  recoveryLink,
}: {
  status: number;
  title: string;
  message: string;
  recoveryLink?: RecoveryLink;
}) {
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
      {recoveryLink ? (
        <p>
          <a href={recoveryLink.href}>{recoveryLink.label}</a>
        </p>
      ) : (
        <LogoutForm />
      )}
    </section>
  );
}
