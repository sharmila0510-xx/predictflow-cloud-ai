import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Award, BarChart3, ScatterChart as ScatterIcon, Play, AlertCircle, RefreshCw, Cpu, Activity } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, LabelList
} from 'recharts';

export default function Results({ setPage, selectedPipelineId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Single-row inference states
  const [inputRow, setInputRow] = useState({});
  const [inferenceResult, setInferenceResult] = useState(null);
  const [inferenceLoading, setInferenceLoading] = useState(false);
  const [inferenceError, setInferenceError] = useState(null);

  useEffect(() => {
    if (!selectedPipelineId) {
      setError('No pipeline selected.');
      setLoading(false);
      return;
    }
    fetchResults();
  }, [selectedPipelineId]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(`/api/pipelines/${selectedPipelineId}`);
      setData(res.data);
      
      // Initialize inference form fields with empty strings
      const cols = res.data.dataset_columns || {};
      const target = res.data.target_column;
      const initialForm = {};
      Object.keys(cols).forEach((colName) => {
        if (colName !== target) {
          initialForm[colName] = '';
        }
      });
      setInputRow(initialForm);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch pipeline results details.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (colName, val) => {
    setInputRow(prev => ({
      ...prev,
      [colName]: val
    }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!selectedPipelineId) return;

    // Convert types: numerical inputs must be sent as float/integer numbers
    const processedInput = {};
    const colsMeta = data.dataset_columns || {};
    
    Object.keys(inputRow).forEach((key) => {
      const val = inputRow[key];
      if (val === '') {
        processedInput[key] = null;
      } else if (colsMeta[key] === 'numeric') {
        processedInput[key] = parseFloat(val);
      } else {
        processedInput[key] = val;
      }
    });

    try {
      setInferenceLoading(true);
      setInferenceError(null);
      const res = await axios.post(`/api/pipelines/${selectedPipelineId}/predict`, {
        input_data: processedInput
      });
      setInferenceResult(res.data);
    } catch (err) {
      console.error(err);
      setInferenceError(err.response?.data?.detail || 'Inference call failed.');
    } finally {
      setInferenceLoading(false);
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

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-zinc-200 dark:bg-zinc-800 rounded-lg max-w-sm"></div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-96 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
          <div className="h-96 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex flex-col gap-3">
        <p className="font-semibold">{error || 'Data could not be loaded.'}</p>
        <button onClick={fetchResults} className="w-fit bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2 text-sm font-medium">
          Retry
        </button>
      </div>
    );
  }

  const isClass = data.prediction_type === 'classification';
  const metrics = data.metrics || {};
  const featureImportances = data.feature_importance || {};
  
  // Format feature importances for Recharts
  const importanceChartData = Object.entries(featureImportances)
    .map(([feature, val]) => ({
      name: feature,
      importance: val
    }))
    .slice(0, 10); // Display top 10 features

  // Format actual vs predicted chart data
  const testPredictions = data.test_predictions || [];
  
  // Scatter plot data for regression or distribution data for classification
  const scatterChartData = testPredictions.map((p, idx) => ({
    id: idx,
    actual: parseFloat(p.actual),
    predicted: parseFloat(p.predicted)
  }));

  // Classification actual vs predicted counts
  const classDistCounts = {};
  testPredictions.forEach((p) => {
    classDistCounts[p.actual] = classDistCounts[p.actual] || { actual: 0, predicted: 0 };
    classDistCounts[p.actual].actual += 1;
    
    classDistCounts[p.predicted] = classDistCounts[p.predicted] || { actual: 0, predicted: 0 };
    classDistCounts[p.predicted].predicted += 1;
  });

  const classChartData = Object.entries(classDistCounts).map(([label, counts]) => ({
    name: label,
    Actual: counts.actual,
    Predicted: counts.predicted
  }));

  return (
    <div className="space-y-8">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Results Dashboard</h1>
          <p className="text-zinc-500 dark:text-zinc-400 mt-1">
            Evaluating <strong className="text-zinc-900 dark:text-zinc-100">{getModelName(data.model_type)}</strong> trained on target <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">{data.target_column}</code>.
          </p>
        </div>
        <button
          onClick={fetchResults}
          className="flex items-center gap-2 bg-white dark:bg-[#1e1e24] hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-lg px-4 py-2.5 font-medium transition-colors shadow-sm text-sm"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {isClass ? (
          <>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Accuracy</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{(metrics.accuracy * 100).toFixed(2)}%</h3>
            </div>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Precision</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{(metrics.precision * 100).toFixed(2)}%</h3>
            </div>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Recall</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{(metrics.recall * 100).toFixed(2)}%</h3>
            </div>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">F1 Score</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{(metrics.f1 * 100).toFixed(2)}%</h3>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Mean Absolute Error</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{metrics.mae?.toFixed(4)}</h3>
            </div>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">RMSE</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{metrics.rmse?.toFixed(4)}</h3>
            </div>
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm col-span-2">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">R² (Coefficient of Determination)</span>
              <h3 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1">{metrics.r2?.toFixed(4)}</h3>
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Feature Importance Card */}
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <BarChart3 className="h-5 w-5 text-blue-500" />
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">Feature Importance</h2>
          </div>
          {importanceChartData.length === 0 ? (
            <div className="text-center py-20 text-zinc-500 dark:text-zinc-400 text-sm">
              No feature importances calculated for this model.
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={importanceChartData} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#27272a" opacity={0.15} />
                  <XAxis type="number" stroke="#71717a" fontSize={11} tickLine={false} />
                  <YAxis dataKey="name" type="category" stroke="#71717a" fontSize={10} width={100} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(9, 9, 11, 0.95)',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      color: '#fafafa'
                    }}
                    itemStyle={{ color: '#60a5fa' }}
                  />
                  <Bar dataKey="importance" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Actual vs Predicted Plot */}
        <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <ScatterIcon className="h-5 w-5 text-emerald-500" />
            <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">Evaluation Alignment</h2>
          </div>
          <div className="h-80">
            {isClass ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272a" opacity={0.15} />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717a" fontSize={11} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'rgba(9, 9, 11, 0.95)',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      color: '#fafafa'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Actual" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Predicted" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.15} />
                  <XAxis type="number" dataKey="actual" name="Actual" stroke="#71717a" fontSize={11} tickLine={false} label={{ value: 'Actual Values', position: 'insideBottom', offset: -5, fill: '#71717a', fontSize: 10 }} />
                  <YAxis type="number" dataKey="predicted" name="Predicted" stroke="#71717a" fontSize={11} tickLine={false} label={{ value: 'Predicted Values', angle: -90, position: 'insideLeft', offset: 10, fill: '#71717a', fontSize: 10 }} />
                  <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{ 
                      backgroundColor: 'rgba(9, 9, 11, 0.95)',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      color: '#fafafa'
                    }}
                  />
                  <Scatter name="Test Samples" data={scatterChartData} fill="#10b981" />
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Manual Prediction Form */}
      <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-[#1e1e24] rounded-xl p-8 shadow-sm max-w-4xl">
        <div className="flex items-center gap-2 mb-6">
          <Cpu className="h-5 w-5 text-blue-500" />
          <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">Predict on New Input</h2>
        </div>
        
        <form onSubmit={handlePredict} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {Object.entries(data.dataset_columns || {}).map(([colName, colType]) => {
              if (colName === data.target_column) return null;
              return (
                <div key={colName} className="flex flex-col">
                  <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5 truncate" title={colName}>
                    {colName} ({colType})
                  </label>
                  <input
                    type={colType === 'numeric' ? 'number' : 'text'}
                    step="any"
                    value={inputRow[colName] || ''}
                    onChange={(e) => handleInputChange(colName, e.target.value)}
                    required
                    placeholder={colType === 'numeric' ? 'e.g. 1.23' : 'e.g. value'}
                    className="w-full bg-[#ffffff] dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-zinc-950 dark:text-zinc-100 transition-all"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="submit"
              disabled={inferenceLoading}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-5 py-2.5 font-medium transition-all shadow-sm text-sm"
            >
              {inferenceLoading ? 'Predicting...' : 'Run Prediction'} <Play className="h-4 w-4 fill-white" />
            </button>

            {inferenceResult && (
              <div className="flex items-center gap-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-6 py-3 shadow-inner">
                <div>
                  <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">Prediction Result</span>
                  <span className="text-base font-bold text-blue-600 dark:text-blue-400">{inferenceResult.predicted_value}</span>
                </div>
                {inferenceResult.confidence !== null && (
                  <div className="border-l border-zinc-200 dark:border-zinc-800 pl-4">
                    <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">Confidence</span>
                    <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {(inferenceResult.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {inferenceError && (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex gap-3 text-sm items-center">
              <AlertCircle className="h-5 w-5 text-red-500" />
              <p>{inferenceError}</p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
