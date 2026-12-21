import { Notification } from "../../components/Notification";
const avatars = [
  { value: "male", label: "Male", width: 1024, height: 1536 },
  { value: "female", label: "Female", width: 765, height: 1024 },
] as const;

export type SignupErrorField =
  "name" | "avatarModel" | "email" | "passwordConfirmation";

export type SignupFormProps = {
  error?: { message: string; field?: SignupErrorField };
  values?: {
    name?: string;
    email?: string;
    avatarModel?: (typeof avatars)[number]["value"];
  };
};

export function SignupForm({ error, values }: SignupFormProps) {
  return (
    <>
      <h1 id="auth-heading">Begin your journey</h1>
      <p>Create your character and find your place in Nexaris.</p>

      {error && (
        <Notification variant="error" focus>
          {error.field ? (
            <a href={`#signup-${error.field}`}>{error.message}</a>
          ) : (
            error.message
          )}
        </Notification>
      )}

      <form id="signup-form" action="/signup" method="POST">
        <div className="form-group">
          <label htmlFor="signup-name">Player name</label>
          {/* oxlint-disable jsx-a11y/autocomplete-valid -- Keep the HTML nickname token. */}
          <input
            type="text"
            id="signup-name"
            name="name"
            defaultValue={values?.name ?? ""}
            aria-describedby="player-name-rules signup-name-error"
            aria-invalid={error?.field === "name" || undefined}
            autoComplete="nickname"
            minLength={3}
            maxLength={24}
            pattern={String.raw`[A-Za-z0-9_\-][A-Za-z0-9_ \-]{1,22}[A-Za-z0-9_\-]`}
            required
          />
          {/* oxlint-enable jsx-a11y/autocomplete-valid */}
          <p
            id="signup-name-error"
            className="text-error form-note"
            hidden={error?.field !== "name"}
          >
            {error?.field === "name" ? error.message : ""}
          </p>
          <p id="player-name-rules" className="text-muted form-note">
            3–24 characters. Use letters A–Z, digits, spaces, underscores, or
            hyphens.
            <br />
            Start and end without a space. Names are case-insensitive.
          </p>
        </div>

        <fieldset className="form-group choice-group">
          <legend>Avatar model</legend>
          <div className="choice-grid choice-grid--compact homepage-avatar-options">
            {avatars.map((avatar) => (
              <label
                key={avatar.value}
                className="choice-card choice-card--compact homepage-avatar-option"
              >
                <img
                  src={`/images/drevan-avatar-${avatar.value}.webp`}
                  alt=""
                  width={avatar.width}
                  height={avatar.height}
                />
                <span>
                  {/* oxlint-disable jsx-a11y/role-supports-aria-props -- Retain invalid feedback on the avatar choices. */}
                  <input
                    type="radio"
                    id={
                      avatar.value === "male"
                        ? "signup-avatarModel"
                        : "signup-avatar-female"
                    }
                    name="avatarModel"
                    value={avatar.value}
                    aria-describedby="signup-avatarModel-error"
                    aria-invalid={error?.field === "avatarModel" || undefined}
                    defaultChecked={
                      (values?.avatarModel ?? "male") === avatar.value
                    }
                    required
                  />
                  {/* oxlint-enable jsx-a11y/role-supports-aria-props */}
                  {avatar.label}
                </span>
              </label>
            ))}
          </div>
          <p
            id="signup-avatarModel-error"
            className="text-error form-note"
            hidden={error?.field !== "avatarModel"}
          >
            {error?.field === "avatarModel" ? error.message : ""}
          </p>
        </fieldset>

        <div className="form-group">
          <label htmlFor="signup-email">Email</label>
          <input
            type="email"
            id="signup-email"
            name="email"
            defaultValue={values?.email ?? ""}
            aria-describedby="signup-email-error"
            aria-invalid={error?.field === "email" || undefined}
            autoComplete="email"
            required
          />
          <p
            id="signup-email-error"
            className="text-error form-note"
            hidden={error?.field !== "email"}
          >
            {error?.field === "email" ? error.message : ""}
          </p>
        </div>
        <div className="form-group">
          <label htmlFor="signup-password">Password</label>
          <input
            type="password"
            id="signup-password"
            name="password"
            aria-describedby="signup-password-error"
            autoComplete="new-password"
            required
          />
          <p
            id="signup-password-error"
            className="text-error form-note"
            hidden
          ></p>
        </div>
        <div className="form-group">
          <label htmlFor="signup-passwordConfirmation">Confirm password</label>
          <input
            type="password"
            id="signup-passwordConfirmation"
            name="passwordConfirmation"
            aria-describedby="signup-passwordConfirmation-error"
            aria-invalid={error?.field === "passwordConfirmation" || undefined}
            autoComplete="new-password"
            required
          />
          <p
            id="signup-passwordConfirmation-error"
            className="text-error form-note"
            hidden={error?.field !== "passwordConfirmation"}
          >
            {error?.field === "passwordConfirmation" ? error.message : ""}
          </p>
        </div>
        <div className="form-group">
          <button className="button--full" type="submit">
            Create account
          </button>
        </div>
      </form>
      <p>
        Already have an account? <a href="/">Log in</a>.
      </p>
    </>
  );
}
