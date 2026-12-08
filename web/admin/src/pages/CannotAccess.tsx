// What WordPress shows on a screen the person lacks the capability for (layout only: the API's
// rules and the actions are the boundary).
export function CannotAccess() {
  return (
    <div className="wrap cannot-access">
      <p role="alert">Sorry, you are not allowed to access this page.</p>
    </div>
  );
}
