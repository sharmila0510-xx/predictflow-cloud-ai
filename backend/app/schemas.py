from datetime import datetime
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

# Dataset schemas
class DatasetBase(BaseModel):
    filename: str
    row_count: int
    column_count: int

class DatasetCreate(DatasetBase):
    file_path: str
    columns_json: str

class DatasetResponse(DatasetBase):
    id: str
    columns: Dict[str, str]  # Parsed from columns_json
    created_at: datetime

    class Config:
        from_attributes = True

class DatasetPreviewResponse(BaseModel):
    id: str
    filename: str
    row_count: int
    column_count: int
    columns: List[Dict[str, str]]  # list of {name: str, type: str}
    preview_rows: List[Dict[str, Any]]

# Pipeline Run schemas
class PipelineRunCreate(BaseModel):
    dataset_id: str
    target_column: str
    prediction_type: str  # "classification" or "regression"
    model_type: str  # "logistic_regression", "random_forest_classifier", "linear_regression", "random_forest_regressor"

class PipelineRunResponse(BaseModel):
    id: str
    dataset_id: str
    target_column: str
    prediction_type: str
    model_type: str
    status: str
    metrics: Optional[Dict[str, float]] = None
    feature_importance: Optional[Dict[str, float]] = None
    model_path: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Prediction schemas
class PredictionRequest(BaseModel):
    input_data: Dict[str, Any]

class PredictionResponse(BaseModel):
    id: str
    pipeline_id: str
    predicted_value: str
    confidence: Optional[float] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Dashboard Stats schemas
class ModelPerformanceStat(BaseModel):
    model_type: str
    prediction_type: str
    metric_name: str
    metric_value: float

class DashboardStatsResponse(BaseModel):
    total_datasets: int
    total_pipelines: int
    total_predictions: int
    recent_runs: List[PipelineRunResponse]
    model_performances: List[ModelPerformanceStat]
