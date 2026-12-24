import { Link, Outlet } from "react-router-dom";

export function AppLayout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <Link to="/" className="app-brand">
            QueryMind AI
          </Link>
          <nav className="app-nav" aria-label="Primary navigation">
            <Link to="/workspaces" className="app-nav__link">
              Workspaces
            </Link>
          </nav>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
