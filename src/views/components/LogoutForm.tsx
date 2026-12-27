export function LogoutForm() {
  return (
    <form action="/logout" method="POST">
      <button className="button--link" type="submit">
        Log out
      </button>
    </form>
  );
}
