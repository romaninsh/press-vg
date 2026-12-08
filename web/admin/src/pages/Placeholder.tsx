export function Placeholder({ title }: { title: string }) {
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{title}</h1>
      <div className="notice notice-info">
        <p>This screen is not built yet. Posts, Categories, Tags and the Dashboard work so far.</p>
      </div>
    </div>
  );
}
