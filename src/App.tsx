/**
 * App — Root application component with routing.
 * Wraps the Digital Twin provider and routes to pages.
 */

import { useState } from 'react';
import { DigitalTwinProvider } from './context/DigitalTwinContext';
import AppShell from './components/layout/AppShell';
import DashboardPage from './pages/DashboardPage';
import DigitalTwinPage from './pages/DigitalTwinPage';
import AgentsPage from './pages/AgentsPage';
import GovernancePage from './pages/GovernancePage';
import SimulationPage from './pages/SimulationPage';
import AnalyzerPage from './pages/AnalyzerPage';

function AppContent() {
  const [currentPath, setCurrentPath] = useState('/');

  const renderPage = () => {
    switch (currentPath) {
      case '/': return <DashboardPage />;
      case '/twin': return <DigitalTwinPage />;
      case '/agents': return <AgentsPage />;
      case '/governance': return <GovernancePage />;
      case '/simulation': return <SimulationPage />;
      case '/analyzer': return <AnalyzerPage />;
      default: return <DashboardPage />;
    }
  };

  return (
    <AppShell currentPath={currentPath} onNavigate={setCurrentPath}>
      {renderPage()}
    </AppShell>
  );
}

export default function App() {
  return (
    <DigitalTwinProvider>
      <AppContent />
    </DigitalTwinProvider>
  );
}
