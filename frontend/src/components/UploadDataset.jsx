import React, { useState } from 'react';
import axios from 'axios';
import { Upload, FileText, CheckCircle2, ChevronRight, AlertCircle, Play } from 'lucide-react';

export default function UploadDataset({ setPage, setSelectedDatasetId }) {
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedDataset, setUploadedDataset] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.name.endsWith('.csv')) {
        setFile(droppedFile);
        setError(null);
      } else {
        setError('Only CSV files are supported.');
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
        setError(null);
      } else {
        setError('Only CSV files are supported.');
      }
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploading(true);
      setError(null);
      const res = await axios.post('/api/datasets/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setUploadedDataset(res.data);
      setSelectedDatasetId(res.data.id);
      
      // Fetch preview
      fetchPreview(res.data.id);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to upload dataset. Please make sure the CSV is valid.');
    } finally {
      setUploading(false);
    }
  };

  const fetchPreview = async (datasetId) => {
    try {
      setLoadingPreview(true);
      const previewRes = await axios.get(`/api/datasets/${datasetId}/preview`);
      setPreviewData(previewRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load preview for the uploaded dataset.');
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Upload Dataset</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-1">Upload a CSV dataset to train or query machine learning models.</p>
      </div>

      {!uploadedDataset ? (
        /* Upload Area */
        <div className="max-w-2xl mx-auto">
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-12 text-center flex flex-col items-center justify-center transition-all ${
              dragActive 
                ? 'border-blue-500 bg-blue-50/10' 
                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-[#0c0c0f]'
            }`}
          >
            <div className="p-4 bg-zinc-100 dark:bg-zinc-800/50 rounded-2xl text-zinc-500 dark:text-zinc-400 mb-4">
              <Upload className="h-8 w-8" />
            </div>
            
            <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Drag and drop your CSV file</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 mb-6">Or click to browse from your computer.</p>
            
            <input 
              type="file" 
              id="fileInput" 
              accept=".csv"
              onChange={handleFileChange}
              className="hidden" 
            />
            <label 
              htmlFor="fileInput"
              className="bg-white dark:bg-[#1e1e24] hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-lg px-4 py-2 font-medium transition-colors shadow-sm text-sm cursor-pointer"
            >
              Choose File
            </label>
          </div>

          {file && (
            <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 mt-6 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate max-w-md">{file.name}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg px-4 py-2 font-medium transition-all shadow-sm text-sm"
              >
                {uploading ? 'Uploading...' : 'Upload File'}
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30 text-red-800 dark:text-red-300 rounded-lg p-4 mt-6 flex gap-3 text-sm items-start">
              <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Upload failed</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Success & Preview Area */
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex gap-4">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-zinc-50 truncate max-w-lg">
                  {uploadedDataset.filename.replace(/^\d+_\d+_/, '')}
                </h3>
                <div className="flex gap-4 text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
                  <span>Rows: <strong className="text-zinc-950 dark:text-zinc-100">{uploadedDataset.row_count}</strong></span>
                  <span>Columns: <strong className="text-zinc-950 dark:text-zinc-100">{uploadedDataset.column_count}</strong></span>
                </div>
              </div>
            </div>
            
            <button
              onClick={() => setPage('create_prediction')}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2.5 font-medium transition-colors shadow-sm text-sm"
            >
              Train Model <Play className="h-4 w-4" />
            </button>
          </div>

          {loadingPreview ? (
            <div className="animate-pulse space-y-6">
              <div className="h-12 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
              <div className="h-64 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
            </div>
          ) : previewData ? (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Columns Schema */}
              <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm lg:col-span-1">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 uppercase tracking-wider mb-4">Schema</h3>
                <div className="space-y-3">
                  {previewData.columns.map((col) => (
                    <div key={col.name} className="flex justify-between items-center py-2 border-b border-zinc-100 dark:border-zinc-800/50 text-sm">
                      <span className="font-mono text-zinc-900 dark:text-zinc-100 truncate pr-2" title={col.name}>{col.name}</span>
                      <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold font-mono ${
                        col.type === 'numeric' 
                          ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-300'
                      }`}>
                        {col.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Data Preview Table */}
              <div className="bg-white dark:bg-[#0c0c0f] border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm lg:col-span-3 flex flex-col justify-between overflow-hidden">
                <div>
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 uppercase tracking-wider mb-4">Data Preview (First 10 Rows)</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 font-mono">
                          {previewData.columns.map((col) => (
                            <th key={col.name} className="pb-3 pr-4 font-semibold">{col.name}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.preview_rows.map((row, idx) => (
                          <tr key={idx} className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors">
                            {previewData.columns.map((col) => (
                              <td key={col.name} className="py-2.5 pr-4 text-zinc-900 dark:text-zinc-200 max-w-[200px] truncate">
                                {row[col.name] !== null && row[col.name] !== undefined ? String(row[col.name]) : <span className="text-zinc-400 font-mono">NaN</span>}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
