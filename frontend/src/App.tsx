import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';
import { LiveDemoPage } from './pages/LiveDemoPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { AuthPage } from './pages/AuthPage';
import { SynopsisPage } from './pages/SynopsisPage';
import { DashboardLayout } from './pages/dashboard/DashboardLayout';
import { OverviewTab } from './pages/dashboard/OverviewTab';
import { ComplaintsTab } from './pages/dashboard/ComplaintsTab';
import { AnalyticsTab } from './pages/dashboard/AnalyticsTab';
import { EmbedStudioTab } from './pages/dashboard/EmbedStudioTab';
import { RulesTab } from './pages/dashboard/RulesTab';
import { NlpLabTab } from './pages/dashboard/NlpLabTab';

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/demo" element={<LiveDemoPage />} />
            <Route path="/storefront" element={<StorefrontPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/synopsis" element={<SynopsisPage />} />

            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<OverviewTab />} />
              <Route path="complaints" element={<ComplaintsTab />} />
              <Route path="analytics" element={<AnalyticsTab />} />
              <Route path="embed" element={<EmbedStudioTab />} />
              <Route path="rules" element={<RulesTab />} />
              <Route path="nlp-lab" element={<NlpLabTab />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
