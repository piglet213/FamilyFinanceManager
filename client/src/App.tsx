import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { FamilyCategoriesProvider } from "./contexts/FamilyCategoriesContext";
import Home from "./pages/Home";

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <FamilyCategoriesProvider><Home /></FamilyCategoriesProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
