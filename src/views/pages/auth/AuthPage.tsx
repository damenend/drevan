import { LocationImage } from "../../components/LocationImage";
import { LoginForm } from "./LoginForm";
import { SignupForm, type SignupFormProps } from "./SignupForm";

export type AuthPageProps =
  | ({ mode: "login" } & Parameters<typeof LoginForm>[0])
  | ({ mode: "register" } & SignupFormProps);

export function AuthPage(props: AuthPageProps) {
  const registering = props.mode === "register";
  return (
    <div className="homepage">
      <section className="homepage-auth" aria-labelledby="auth-heading">
        <nav className="link-nav link-nav--auth" aria-label="Account access">
          <a href="/" aria-current={registering ? undefined : "page"}>
            Log in
          </a>
          <a
            href="/?view=register"
            aria-current={registering ? "page" : undefined}
          >
            Create an account
          </a>
        </nav>
        {registering ? (
          <SignupForm error={props.error} values={props.values} />
        ) : (
          <LoginForm email={props.email} error={props.error} />
        )}
      </section>
      <section className="homepage-intro" aria-labelledby="world-intro">
        <h2 id="world-intro">Life among the ruins</h2>
        <p>
          In Drevan, people make a living among the remnants of civilizations
          that once worked magic and machinery side by side. Find your footing
          in Nexaris, then decide how far beyond it you’re willing to go.
        </p>
      </section>
      <div className="homepage-art">
        <LocationImage
          src="/images/drevan-homepage.webp"
          alt="Ruined stone arches overlook waterfalls and a city of illuminated towers."
          width={1600}
          height={900}
          banner
          flush
        />
      </div>
    </div>
  );
}
