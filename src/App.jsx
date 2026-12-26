import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Sidebar from './components/layout/Sidebar';
import TopBar from './components/layout/TopBar';
import FleetScene from './components/common/FleetScene';

// Pages
import Dashboard from './pages/Dashboard';
import RFQInbox from './pages/RFQInbox';
import RFQReview from './pages/RFQReview';
import QuoteBuilder from './pages/QuoteBuilder';
import Loads from './pages/Loads';
import Carriers from './pages/Carriers';
import Customers from './pages/Customers';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Login from './pages/Login';
import FreightRouteMap from './pages/FreightRouteMap';
import ConfirmedOrders from './pages/ConfirmedOrders';
import OperationsHub from './pages/OperationsHub';
import IntegrationsHub from './pages/IntegrationsHub';
import GrowthAndAdmin from './pages/GrowthAndAdmin';
import BrokerageOperations from './pages/BrokerageOperations';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => window.location.pathname.match(/^\/rfq\/([^/]+)\/route\/?$/) ? 'route-map' : 'dashboard');
  const [selectedRfqId, setSelectedRfqId] = useState(null);
  const [routeRfqId, setRouteRfqId] = useState(() => window.location.pathname.match(/^\/rfq\/([^/]+)\/route\/?$/)?.[1] || null);

  useEffect(() => {
    const syncRoute = () => {
      const routeId = window.location.pathname.match(/^\/rfq\/([^/]+)\/route\/?$/)?.[1] || null;
      setRouteRfqId(routeId);
      if (routeId) setCurrentPage('route-map');
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  useEffect(() => {
    if (currentPage === 'route-map' && selectedRfqId) {
      window.history.pushState({}, '', `/rfq/${encodeURIComponent(selectedRfqId)}/route`);
      setRouteRfqId(encodeURIComponent(selectedRfqId));
    }
  }, [currentPage, selectedRfqId]);

  // Page routing
  const renderPage = () => {
    if (routeRfqId) return <FreightRouteMap rfqId={decodeURIComponent(routeRfqId)} onBack={() => {
      setSelectedRfqId(decodeURIComponent(routeRfqId));
      window.history.pushState({}, '', '/');
      setRouteRfqId(null);
      setCurrentPage('review');
    }} />;
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard onNavigate={setCurrentPage} />;
      case 'inbox':
        return <RFQInbox onNavigate={setCurrentPage} onSelectRFQ={setSelectedRfqId} />;
      case 'review':
        return <RFQReview onNavigate={setCurrentPage} selectedRfqId={selectedRfqId} />;
      case 'quote-builder':
        return <QuoteBuilder onNavigate={setCurrentPage} selectedRfqId={selectedRfqId} />;
      case 'confirmed-orders':
        return <ConfirmedOrders onNavigate={setCurrentPage} onSelectRFQ={setSelectedRfqId} />;
      case 'daily-operations':
        return <BrokerageOperations />;
      case 'loads':
        return <Loads />;
      case 'carriers':
        return <Carriers selectedRfqId={selectedRfqId} />;
      case 'customers':
        return <Customers />;
      case 'reports':
        return <Reports />;
      case 'platform-hub':
        return <OperationsHub />;
      case 'integrations-hub':
        return <IntegrationsHub />;
      case 'growth-admin':
        return <GrowthAndAdmin />;
      case 'settings':
        return <Settings />;
      case 'route-map':
        if (!selectedRfqId) return <p className="rounded-xl border bg-white p-5 text-sm text-slate-600">Select an RFQ before opening its route map.</p>;
        return <FreightRouteMap rfqId={selectedRfqId} onBack={() => { window.history.pushState({}, '', '/'); setRouteRfqId(null); setCurrentPage('review'); }} />;
      default:
        return <Dashboard onNavigate={setCurrentPage} />;
    }
  };

  if (!isAuthenticated) {
    return <Login onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-[#0F172A] overflow-hidden selection:bg-blue-600 selection:text-white">
      {/* Dark Navy Sidebar */}
      <Sidebar 
        currentPage={currentPage} 
        onNavigate={setCurrentPage}
        onLogout={() => setIsAuthenticated(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <TopBar currentPage={currentPage} onNavigate={setCurrentPage} />

        {/* Scrollable Viewport with Animated Transitions */}
        <main className="flex-1 overflow-y-auto px-6 py-6 bg-[#F8FAFC]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
            >
              {currentPage === 'dashboard' && !routeRfqId && <FleetScene />}
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

    </div>
  );
}
