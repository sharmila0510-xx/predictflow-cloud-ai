import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Play, Database, Tag, Activity, Settings, AlertCircle } from 'lucide-react';

export default function CreatePrediction({ setPage, selectedDatasetId, setSelectedDatasetId, setSelectedPipelineId }) {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Selection States
  const [datasetId, setDatasetId] = useState(selectedDatasetId || '');
  const [columns, setColumns] = useState([]);
  const [targetColumn, setTargetColumn] = useState('');
  const [predictionType, setPredictionType] = useState('classification'); // classification or regression
  const [modelType, setModelType] = useState('logistic_regression');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchDatasets();
  }, []);

  useEffect(() => {
    if (datasetId) {
      fetchDatasetColumns(datasetId);
      setSelectedDatasetId(datasetId);
    } else {
      setColumns([]);
      setTargetColumn('');
    }
  }, [datasetId]);

  // Dynamic Auto-detection of prediction type and model based on target column
  useEffect(() => {
    if (!targetColumn || columns.length === 0) return;
    
    const targetColMeta = columns.find(c => c.name === targetColumn);
    if (targetColMeta) {
      if (targetColMeta.type === 'categorical') {
        // Categorical columns can only be Classification
        setPredictionType('classification');
        setModelType('logistic_regression');
      } else {
        // Numerical columns default to Regression but can be Classification
        setPredictionType('regression');
        setModelType('random_forest_regressor');
      }
    }
  }, [targetColumn, columns]);

  const fetchDatasets = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/datasets');
      setDatasets(res.data);
      if (res.data.length > 0 && !datasetId) {
        setDatasetId(res.data[0].id);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch uploaded datasets.');
    } finally {
      setLoading(false);
    }
  };

  const fetchDatasetColumns = async (id) => {
    try {
      const res = await axios.get(`/api/datasets/${id}/preview`);
      setColumns(res.data.columns);
      if (res.data.columns.length > 0) {
        // Choose the last column as default target (traditional)
        const defaultTarget = res.data.columns[res.data.columns.length - 1].name;
        setTargetColumn(defaultTarget);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dataset columns metadata.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!datasetId || !targetColumn || !predictionType || !modelType) return;

    try {
      setSubmitting(true);
      setError(null);
      const res = await axios.post('/api/pipelines/run', {
        dataset_id: datasetId,
        target_column: targetColumn,
        prediction_type: predictionType,
        model_type: modelType
      });

      setSelectedPipelineId(res.data.id);
      setPage('monitor');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to start prediction pipeline.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-zinc-200 dark:bg-zinc-800 rounded-lg max-w-sm"></div>
        <div className="h-64 bg-zinc-200 dark:bg-zinc-800 rounded-xl max-w-3xl"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Create Prediction</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-1">Configure and launch a machine learning pipeline run.</p>
      </div>

      {datasets.length === 0 ? (
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center max-w-3xl shadow-sm">
          <Database className="h-8 w-8 text-zinc-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">No datasets uploaded</h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 mb-6">Upload a CSV dataset first to enable model training.</p>
          <button
            onClick={() => setPage('upload')}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-sm"
          >
            Upload Dataset
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="max-w-3xl bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-[#1e1e24] rounded-xl p-8 shadow-sm space-y-6">
          
          {/* Dataset Selection */}
          <div className="flex flex-col">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 uppercase tracking-wider">Select Dataset</label>
            <div className="relative">
              <select
                value={datasetId}
                onChange={(e) => setDatasetId(e.target.value)}
                className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all cursor-pointer appearance-none"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.filename.replace(/^\d+_\d+_/, '')} ({d.row_count} rows, {d.column_count} columns)
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                <Database className="h-4 w-4" />
              </div>
            </div>
          </div>

          {/* Target Column Selection */}
          <div className="flex flex-col">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 uppercase tracking-wider">Target Column</label>
            <div className="relative">
              <select
                value={targetColumn}
                onChange={(e) => setTargetColumn(e.target.value)}
                className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all cursor-pointer appearance-none"
              >
                {columns.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name} ({col.type})
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                <Tag className="h-4 w-4" />
              </div>
            </div>
          </div>

          {/* Task (Prediction) Type & Model Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Task Selection */}
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 uppercase tracking-wider">Prediction Type</label>
              <div className="relative">
                <select
                  value={predictionType}
                  onChange={(e) => {
                    const newType = e.target.value;
                    setPredictionType(newType);
                    // Reset model defaults
                    if (newType === 'classification') {
                      setModelType('logistic_regression');
                    } else {
                      setModelType('random_forest_regressor');
                    }
                  }}
                  disabled={columns.find(c => c.name === targetColumn)?.type === 'categorical'}
                  className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed appearance-none"
                >
                  <option value="classification">Classification</option>
                  <option value="regression">Regression</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                  <Activity className="h-4 w-4" />
                </div>
              </div>
              {columns.find(c => c.name === targetColumn)?.type === 'categorical' && (
                <p className="text-[11px] text-zinc-500 mt-1">
                  Regression is disabled because target column is categorical.
                </p>
              )}
            </div>

            {/* Model Selection */}
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 uppercase tracking-wider">Algorithm Model</label>
              <div className="relative">
                <select
                  value={modelType}
                  onChange={(e) => setModelType(e.target.value)}
                  className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all cursor-pointer appearance-none"
                >
                  {predictionType === 'classification' ? (
                    <>
                      <option value="logistic_regression">Logistic Regression</option>
                      <option value="random_forest_classifier">Random Forest Classifier</option>
                    </>
                  ) : (
                    <>
                      <option value="linear_regression">Linear Regression</option>
                      <option value="random_forest_regressor">Random Forest Regressor</option>
                    </>
                  )}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-500">
                  <Settings className="h-4 w-4" />
                </div>
              </div>
            </div>

          </div>

          {/* Submit */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-5 py-2.5 font-medium transition-all shadow-sm text-sm"
            >
              {submitting ? 'Starting Run...' : 'Run Pipeline'} <Play className="h-4 w-4 fill-white" />
            </button>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex gap-3 text-sm items-start">
              <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Pipeline training failed to start</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
