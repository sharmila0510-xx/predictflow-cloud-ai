import React, { useState } from 'react';
import { LayoutDashboard, Upload, Play, History as HistoryIcon, Layers } from 'lucide-react';

import ThemeToggle from './components/ThemeToggle';
import Dashboard from './components/Dashboard';
import UploadDataset from './components/UploadDataset';
import CreatePrediction from './components/CreatePrediction';
import PipelineMonitor from './components/PipelineMonitor';
import Results from './components/Results';
import History from './components/History';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [selectedPipelineId, setSelectedPipelineId] = useState('');

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return (
          <Dashboard 
            setPage={setPage} 
            setSelectedPipelineId={setSelectedPipelineId} 
          />
        );
      case 'upload':
        return (
          <UploadDataset 
            setPage={setPage} 
            setSelectedDatasetId={setSelectedDatasetId} 
          />
        );
      case 'create_prediction':
        return (
          <CreatePrediction 
            setPage={setPage} 
            selectedDatasetId={selectedDatasetId} 
            setSelectedDatasetId={setSelectedDatasetId}
            setSelectedPipelineId={setSelectedPipelineId} 
          />
        );
      case 'monitor':
        return (
          <PipelineMonitor 
            setPage={setPage} 
            selectedPipelineId={selectedPipelineId} 
          />
        );
      case 'results':
        return (
          <Results 
            setPage={setPage} 
            selectedPipelineId={selectedPipelineId} 
          />
        );
      case 'history':
        return (
          <History 
            setPage={setPage} 
            setSelectedPipelineId={setSelectedPipelineId} 
          />
        );
      default:
        return <Dashboard setPage={setPage} />;
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload Dataset', icon: Upload },
    { id: 'create_prediction', label: 'Create Prediction', icon: Play },
    { id: 'history', label: 'History Archive', icon: HistoryIcon }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-[#09090b] text-zinc-950 dark:text-zinc-50 font-sans antialiased transition-colors duration-200">
      
      {/* Header Row */}
      <header className="sticky top-0 z-40 w-full border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-[#0c0c0f]/85 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
          <div 
            onClick={() => setPage('dashboard')} 
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20">
              <Layers className="h-5 w-5" />
            </div>
            <span className="font-bold tracking-tight text-lg text-zinc-950 dark:text-zinc-50">PredictFlow</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = page === item.id || 
                (item.id === 'create_prediction' && page === 'monitor') ||
                (item.id === 'create_prediction' && page === 'results');
                
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    isActive 
                      ? 'bg-zinc-100 dark:bg-zinc-850 text-blue-600 dark:text-blue-400' 
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto p-6 md:p-8">
        <div className="fade-in-animation">
          {renderPage()}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6 text-center text-xs text-zinc-500 dark:text-zinc-650 bg-white dark:bg-[#0c0c0f] mt-12">
        <div className="max-w-[1400px] mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p>© {new Date().getFullYear()} PredictFlow. Cloud-Ready AI Automation Pipeline.</p>
          <div className="flex gap-4 font-semibold">
            <span className="cursor-default">Version 1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
