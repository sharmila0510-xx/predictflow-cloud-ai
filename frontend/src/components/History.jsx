import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Eye, Activity, AlertTriangle, Cpu, Loader2, Calendar } from 'lucide-react';

export default function History({ setPage, setSelectedPipelineId }) {
  const [pipelines, setPipelines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    fetchPipelines();
  }, []);

  const fetchPipelines = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/pipelines');
      setPipelines(res.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch pipeline runs history.');
    } finally {
      setLoading(false);
    }
  };

  const getModelName = (slug) => {
    const names = {
      logistic_regression: 'Logistic Regression',
      random_forest_classifier: 'Random Forest Classifier',
      linear_regression: 'Linear Regression',
      random_forest_regressor: 'Random Forest Regressor'
    };
    return names[slug] || slug;
  };

  // Filter logic
  const filteredPipelines = pipelines.filter((run) => {
    const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
    const matchesType = typeFilter === 'all' || run.prediction_type === typeFilter;
    return matchesStatus && matchesType;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/30';
      case 'failed':
        return 'bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/30';
      default:
        return 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/30';
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-zinc-200 dark:bg-zinc-800 rounded-lg max-w-sm"></div>
        <div className="h-64 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Pipeline History</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-1">Review previously executed model training pipelines.</p>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex gap-3 text-sm items-start max-w-4xl">
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Toolbar / Filters */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-[#1e1e24] p-4 rounded-xl shadow-sm justify-between">
        <div className="flex gap-4">
          {/* Status Filter */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-450 uppercase mb-1.5 tracking-wider">Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 text-xs shadow-sm text-zinc-900 dark:text-zinc-100 cursor-pointer focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="training">Training</option>
              <option value="preprocessing">Preprocessing</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          {/* Type Filter */}
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-450 uppercase mb-1.5 tracking-wider">Type</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1.5 text-xs shadow-sm text-zinc-900 dark:text-zinc-100 cursor-pointer focus:outline-none"
            >
              <option value="all">All prediction types</option>
              <option value="classification">Classification</option>
              <option value="regression">Regression</option>
            </select>
          </div>
        </div>
        
        <button
          onClick={fetchPipelines}
          className="flex items-center gap-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-xs self-end"
        >
          Refresh Data
        </button>
      </div>

      {/* History Grid/Table */}
      <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm overflow-hidden">
        {filteredPipelines.length === 0 ? (
          <div className="text-center py-16 text-zinc-500 dark:text-zinc-400 text-sm">
            No pipeline runs matching the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 text-zinc-500 dark:text-zinc-400">
                  <th className="px-6 py-4 font-semibold">Model Run</th>
                  <th className="px-6 py-4 font-semibold">Target Column</th>
                  <th className="px-6 py-4 font-semibold">Prediction Type</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">F1 / R²</th>
                  <th className="px-6 py-4 font-semibold">Run Date</th>
                  <th className="px-6 py-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPipelines.map((run) => (
                  <tr 
                    key={run.id}
                    className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/30 transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-zinc-900 dark:text-zinc-100">
                      {getModelName(run.model_type)}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {run.target_column}
                    </td>
                    <td className="px-6 py-4 text-zinc-650 dark:text-zinc-350 capitalize">
                      {run.prediction_type}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize ${getStatusBadge(run.status)}`}>
                        {run.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-zinc-900 dark:text-zinc-200">
                      {run.status === 'completed' && run.metrics
                        ? (run.metrics.f1 || run.metrics.r2)?.toFixed(4)
                        : '-'}
                    </td>
                    <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(run.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {run.status === 'completed' ? (
                        <button
                          onClick={() => {
                            setSelectedPipelineId(run.id);
                            setPage('results');
                          }}
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium transition-colors text-xs"
                        >
                          <Eye className="h-4 w-4" /> View Results
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setSelectedPipelineId(run.id);
                            setPage('monitor');
                          }}
                          className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 font-medium transition-colors text-xs"
                        >
                          <Activity className="h-4 w-4" /> Monitor Run
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
