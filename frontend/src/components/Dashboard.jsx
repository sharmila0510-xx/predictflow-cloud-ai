import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Database, Cpu, TrendingUp, ArrowRight, Play, Upload } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function Dashboard({ setPage, setSelectedPipelineId }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/dashboard/stats');
      setStats(res.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard statistics.');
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

  const formatMetric = (val) => {
    if (val === undefined || val === null) return '-';
    return val.toFixed(4);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
          ))}
        </div>
        <div className="h-96 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex flex-col gap-3">
        <p className="font-semibold">{error}</p>
        <button onClick={fetchStats} className="w-fit bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2 text-sm font-medium">
          Retry
        </button>
      </div>
    );
  }

  // Pre-process chart data
  const chartData = stats?.model_performances?.map(item => ({
    name: getModelName(item.model_type),
    [item.metric_name]: item.metric_value
  })) || [];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">PredictFlow</h1>
          <p className="text-zinc-500 dark:text-zinc-400 mt-1">Cloud-based automated machine learning training and prediction pipeline.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => setPage('upload')}
            className="flex items-center gap-2 bg-white dark:bg-[#1e1e24] hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-sm"
          >
            <Upload className="h-4 w-4" /> Upload Dataset
          </button>
          <button 
            onClick={() => setPage('create_prediction')}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-sm"
          >
            <Play className="h-4 w-4" /> Train Model
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex items-center justify-between shadow-sm interactive-card">
          <div>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Total Datasets</p>
            <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{stats?.total_datasets}</h3>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl">
            <Database className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex items-center justify-between shadow-sm interactive-card">
          <div>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Pipeline Runs</p>
            <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{stats?.total_pipelines}</h3>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <Cpu className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 flex items-center justify-between shadow-sm interactive-card">
          <div>
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Total Predictions</p>
            <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{stats?.total_predictions}</h3>
          </div>
          <div className="p-3 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-xl">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Runs Table */}
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">Recent Pipelines</h2>
              <button 
                onClick={() => setPage('history')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
              >
                View all <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            {stats?.recent_runs?.length === 0 ? (
              <div className="text-center py-12 text-zinc-500 dark:text-zinc-400 text-sm">
                No pipeline runs created yet. Click "Train Model" to start.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">
                      <th className="pb-3 font-semibold">Model</th>
                      <th className="pb-3 font-semibold">Target</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold text-right">Metric</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats?.recent_runs?.map((run) => (
                      <tr 
                        key={run.id}
                        onClick={() => {
                          if (run.status === 'completed') {
                            setSelectedPipelineId(run.id);
                            setPage('results');
                          } else {
                            setSelectedPipelineId(run.id);
                            setPage('monitor');
                          }
                        }}
                        className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 font-medium text-zinc-950 dark:text-zinc-50">
                          {getModelName(run.model_type)}
                        </td>
                        <td className="py-3 text-zinc-500 dark:text-zinc-400 font-mono text-xs">{run.target_column}</td>
                        <td className="py-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border ${
                            run.status === 'completed' 
                              ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/30'
                              : run.status === 'failed'
                              ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/30'
                              : 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/30'
                          }`}>
                            {run.status}
                          </span>
                        </td>
                        <td className="py-3 text-right font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {run.status === 'completed' && run.metrics
                            ? formatMetric(run.metrics.f1 || run.metrics.r2)
                            : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Model Performance Comparison Chart */}
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-[#1e1e24] rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mb-6">Model Comparison</h2>
          {chartData.length === 0 ? (
            <div className="text-center py-20 text-zinc-500 dark:text-zinc-400 text-sm">
              No performance data to display. Complete a pipeline run to compare model performance.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272a" opacity={0.15} />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} />
                  <YAxis stroke="#71717a" fontSize={12} tickLine={false} domain={[0, 1]} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(9, 9, 11, 0.95)',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      color: '#fafafa'
                    }}
                    itemStyle={{ color: '#60a5fa' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                  <Bar dataKey="F1 Score" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Classification (F1)" />
                  <Bar dataKey="R² Score" fill="#10b981" radius={[4, 4, 0, 0]} name="Regression (R²)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
