import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./app/routes";
import { DesktopTitleBar } from "./components/app/DesktopTitleBar";
import { ThemeProvider } from "./components/theme/ThemeProvider";
import { AuthProvider } from "./features/auth/AuthContext";

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <div className="flex h-screen flex-col overflow-hidden">
            <DesktopTitleBar />
            <div data-app-scroll-container className="min-h-0 flex-1 overflow-y-auto scroll-smooth">
              <AppRoutes />
            </div>
          </div>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
