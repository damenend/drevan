import { Notification } from "../../components/Notification";
export function LoginForm({
  email,
  error,
}: {
  email?: string;
  error?: { message: string };
}) {
  return (
    <>
      <h1 id="auth-heading">Welcome back</h1>
      <p>Return to your adventures in Drevan.</p>
      {error && (
        <Notification variant="error" focus>
          {error.message}
        </Notification>
      )}
      <form action="/login" method="POST">
        <div className="form-group">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            name="email"
            defaultValue={email ?? ""}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div className="form-group">
          <button className="button--full" type="submit">
            Log in
          </button>
        </div>
      </form>
      <p>
        New to Drevan? <a href="/?view=register">Create an account</a>.
      </p>
    </>
  );
}
