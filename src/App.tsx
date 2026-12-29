import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/Dashboard";
import { FlashcardsPage } from "./pages/Flashcards";
import { LabPage } from "./pages/Lab";
import { McqPage } from "./pages/Mcq";
import { SimulatorPage } from "./pages/Simulator";
import { WorkspacePage } from "./pages/Workspace";
import { ProgressProvider } from "./state/progress";
import { ThemeProvider } from "./state/theme";

export default function App() {
  return (
    <ThemeProvider>
      <ProgressProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="simulator" element={<SimulatorPage />} />
              <Route path="simulator/:track/:id" element={<WorkspacePage />} />
              <Route path="flashcards" element={<FlashcardsPage />} />
              <Route path="mcq" element={<McqPage />} />
              <Route path="lab" element={<LabPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ProgressProvider>
    </ThemeProvider>
  );
}
