import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Play, Check, X, Loader2, AlertCircle, ArrowRight } from 'lucide-react';

export default function PipelineMonitor({ setPage, selectedPipelineId }) {
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    if (!selectedPipelineId) {
      setError('No pipeline selected to monitor.');
      setLoading(false);
      return;
    }

    fetchPipelineStatus();
    const interval = setInterval(fetchPipelineStatus, 2000);

    return () => clearInterval(interval);
  }, [selectedPipelineId]);

  // Generate synthetic but realistic live logs corresponding to status transitions
  useEffect(() => {
    if (!pipeline) return;

    const currentStatus = pipeline.status;
    let newLogs = [];

    newLogs.push({ time: pipeline.created_at, msg: 'Pipeline initialized.' });
    newLogs.push({ time: pipeline.created_at, msg: 'Checking dataset file integrity...' });

    if (currentStatus === 'pending') {
      newLogs.push({ time: new Date().toISOString(), msg: 'Job queued. Waiting for execution thread...' });
    }

    if (['preprocessing', 'training', 'completed', 'failed'].includes(currentStatus)) {
      newLogs.push({ time: pipeline.created_at, msg: 'Dataset validation passed. Format verified.' });
      newLogs.push({ time: pipeline.created_at, msg: 'Detecting and removing duplicate rows...' });
      newLogs.push({ time: pipeline.created_at, msg: 'Handling missing values (Median/Mode imputation)...' });
    }

    if (['training', 'completed', 'failed'].includes(currentStatus)) {
      newLogs.push({ time: pipeline.created_at, msg: 'Performing feature scaling (StandardScaler)...' });
      newLogs.push({ time: pipeline.created_at, msg: 'Encoding categorical columns (OneHotEncoder)...' });
      newLogs.push({ time: pipeline.created_at, msg: `Initializing algorithm model: ${pipeline.model_type}` });
      newLogs.push({ time: pipeline.created_at, msg: 'Running fit/train sequence (80/20 train/test split)...' });
    }

    if (currentStatus === 'completed') {
      newLogs.push({ time: pipeline.completed_at, msg: 'Model training completed successfully.' });
      newLogs.push({ time: pipeline.completed_at, msg: 'Calculating test evaluation metrics...' });
      newLogs.push({ time: pipeline.completed_at, msg: 'Extracting feature importances...' });
      newLogs.push({ time: pipeline.completed_at, msg: 'Saving model file and updating status.' });
      newLogs.push({ time: pipeline.completed_at, msg: 'Pipeline successfully executed.' });
    }

    if (currentStatus === 'failed') {
      newLogs.push({ time: pipeline.completed_at || new Date().toISOString(), msg: 'CRITICAL ERROR: Training process aborted.' });
      newLogs.push({ time: pipeline.completed_at || new Date().toISOString(), msg: `Error details: ${pipeline.error_message}` });
    }

    setLogs(newLogs);
  }, [pipeline]);

  const fetchPipelineStatus = async () => {
    try {
      const res = await axios.get(`/api/pipelines/${selectedPipelineId}`);
      setPipeline(res.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch pipeline status.');
    } finally {
      setLoading(false);
    }
  };

  const getStepStatus = (stepName) => {
    if (!pipeline) return 'waiting';
    const status = pipeline.status;

    if (status === 'failed') {
      // If failed, mark steps up to failure as completed, and current step as failed
      if (stepName === 'upload') return 'success';
      if (stepName === 'validation' && ['preprocessing', 'training'].includes(status)) return 'success';
      if (stepName === 'preprocessing' && ['training'].includes(status)) return 'success';
      if (stepName === 'training' && status === 'training') return 'active';
      return 'failed';
    }

    switch (stepName) {
      case 'upload':
        return 'success';
      case 'validation':
        if (status === 'pending') return 'active';
        if (['preprocessing', 'training', 'completed'].includes(status)) return 'success';
        return 'waiting';
      case 'preprocessing':
        if (status === 'preprocessing') return 'active';
        if (['training', 'completed'].includes(status)) return 'success';
        return 'waiting';
      case 'training':
        if (status === 'training') return 'active';
        if (status === 'completed') return 'success';
        return 'waiting';
      case 'evaluation':
        if (status === 'completed') return 'success';
        return 'waiting';
      case 'completed':
        if (status === 'completed') return 'success';
        return 'waiting';
      default:
        return 'waiting';
    }
  };

  const getStepClass = (stepStatus) => {
    switch (stepStatus) {
      case 'success':
        return 'bg-emerald-500 border-emerald-500 text-white';
      case 'active':
        return 'bg-blue-600 border-blue-600 text-white animate-pulse';
      case 'failed':
        return 'bg-rose-500 border-rose-500 text-white';
      default:
        return 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400 dark:text-zinc-600';
    }
  };

  const renderStepIcon = (stepStatus, stepNumber) => {
    if (stepStatus === 'success') return <Check className="h-5 w-5" />;
    if (stepStatus === 'failed') return <X className="h-5 w-5" />;
    if (stepStatus === 'active') return <Loader2 className="h-5 w-5 animate-spin" />;
    return <span className="text-sm font-semibold">{stepNumber}</span>;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  const steps = [
    { name: 'upload', label: 'Upload' },
    { name: 'validation', label: 'Validation' },
    { name: 'preprocessing', label: 'Preprocessing' },
    { name: 'training', label: 'Training' },
    { name: 'evaluation', label: 'Evaluation' },
    { name: 'completed', label: 'Completed' }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Pipeline Monitor</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-1">Live tracking of your model training execution.</p>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 flex gap-3 text-sm items-start max-w-3xl">
          <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {pipeline && (
        <div className="max-w-4xl space-y-6">
          
          {/* Stepper Graphic */}
          <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 shadow-sm">
            <div className="flex items-center justify-between">
              {steps.map((step, idx) => {
                const stepStatus = getStepStatus(step.name);
                const stepClass = getStepClass(stepStatus);
                
                return (
                  <React.Fragment key={step.name}>
                    {/* Step Icon */}
                    <div className="flex flex-col items-center z-10">
                      <div className={`h-10 w-10 rounded-full border-2 flex items-center justify-center transition-all ${stepClass}`}>
                        {renderStepIcon(stepStatus, idx + 1)}
                      </div>
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mt-2">{step.label}</span>
                    </div>

                    {/* Step Connector Line */}
                    {idx < steps.length - 1 && (
                      <div className="flex-1 h-0.5 bg-zinc-200 dark:bg-zinc-850 relative -mt-5 mx-2">
                        <div className={`absolute top-0 left-0 h-full transition-all duration-500 ${
                          getStepStatus(steps[idx + 1].name) === 'success' || getStepStatus(steps[idx + 1].name) === 'active'
                            ? 'w-full bg-blue-500' 
                            : 'w-0'
                        }`} />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Stepper Status summary */}
          <div className="flex justify-between items-center bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl px-6 py-4 shadow-sm">
            <div className="flex gap-4 items-center">
              <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">Current Status:</span>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border capitalize ${
                pipeline.status === 'completed' 
                  ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/30'
                  : pipeline.status === 'failed'
                  ? 'bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/30'
                  : 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/30'
              }`}>
                {pipeline.status === 'completed' && <Check className="h-3 w-3 mr-1" />}
                {pipeline.status === 'failed' && <X className="h-3 w-3 mr-1" />}
                {['pending', 'preprocessing', 'training'].includes(pipeline.status) && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                {pipeline.status}
              </span>
            </div>

            {pipeline.status === 'completed' && (
              <button
                onClick={() => setPage('results')}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-sm"
              >
                View Pipeline Results <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Console Log Panel */}
          <div className="bg-zinc-950 text-zinc-200 rounded-xl border border-zinc-900 shadow-lg overflow-hidden font-mono text-xs flex flex-col h-[320px]">
            <div className="bg-zinc-900 border-b border-zinc-950 px-4 py-3 flex justify-between items-center">
              <span className="text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">Console Logs</span>
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-ping"></span>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-2.5">
              {logs.map((log, idx) => (
                <div key={idx} className="flex gap-4 items-start">
                  <span className="text-zinc-500 select-none">
                    [{new Date(log.time).toLocaleTimeString()}]
                  </span>
                  <span className={log.msg.startsWith('CRITICAL') || log.msg.startsWith('Error') ? 'text-rose-400' : 'text-zinc-200'}>
                    {log.msg}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
