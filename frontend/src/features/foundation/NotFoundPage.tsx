import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section className="foundation-card">
      <h1>Page Not Found</h1>
      <p className="foundation-subtitle">The requested route does not exist in this foundation build.</p>
      <Link to="/">Return to Foundation Status</Link>
    </section>
  );
}
