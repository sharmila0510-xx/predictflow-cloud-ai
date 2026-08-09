import os
import json
import datetime
import traceback
from typing import List, Dict, Any

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.config import settings
from app.db import engine, Base, get_db, SessionLocal
from app import models, schemas
from app.storage import storage_provider
from app.ml.pipeline import validate_csv, predict_on_new_data

# Create DB tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PredictFlow Backend API",
    description="REST API for Predicting Flow AI Prediction Pipeline",
    version="1.0.0"
)

# CORS configurations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all for development, restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def train_pipeline_task(run_id: str):
    """Background task to run the machine learning pipeline."""
    db = SessionLocal()
    try:
        run = db.query(models.PipelineRun).filter(models.PipelineRun.id == run_id).first()
        if not run:
            return
        
        run.status = "preprocessing"
        db.commit()
        
        dataset = db.query(models.Dataset).filter(models.Dataset.id == run.dataset_id).first()
        if not dataset:
            run.status = "failed"
            run.error_message = "Dataset record not found in database."
            run.completed_at = datetime.datetime.utcnow()
            db.commit()
            return

        # Resolve dataset file path
        csv_path = storage_provider.get_file_path(dataset.filename, folder="uploads")
        if not os.path.exists(csv_path):
            # If dataset file doesn't exist, try local preview location
            # (In case it's in the upload dir but not synced)
            csv_path = os.path.join(settings.UPLOAD_DIR, dataset.filename)

        model_filename = f"{run.id}.joblib"
        model_path = os.path.join(settings.MODEL_DIR, model_filename)
        
        run.status = "training"
        db.commit()
        
        from app.ml.pipeline import train_pipeline
        metrics, feature_importance, test_predictions = train_pipeline(
            file_path=csv_path,
            target_column=run.target_column,
            prediction_type=run.prediction_type,
            model_type=run.model_type,
            model_save_path=model_path
        )
        
        # Save model path local
        run.model_path = model_filename
        
        # Upload model to GCS if configured
        storage_provider.upload_model(model_path, model_filename)
        
        run.status = "completed"
        # Pack metrics and test predictions into metrics_json
        results_data = {
            "metrics": metrics,
            "test_predictions": test_predictions
        }
        run.metrics_json = json.dumps(results_data)
        run.feature_importance_json = json.dumps(feature_importance)
        run.completed_at = datetime.datetime.utcnow()
        db.commit()
        
    except Exception as e:
        db.rollback()
        run = db.query(models.PipelineRun).filter(models.PipelineRun.id == run_id).first()
        if run:
            run.status = "failed"
            run.error_message = f"{str(e)}\n{traceback.format_exc()}"
            run.completed_at = datetime.datetime.utcnow()
            db.commit()
        print(f"Error in training pipeline run {run_id}: {e}")
        traceback.print_exc()
    finally:
        db.close()

# API Endpoints

@app.post("/api/datasets/upload", response_model=schemas.DatasetResponse)
async def upload_dataset(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
        
    # Generate unique filename to prevent collision
    timestamp = datetime.datetime.utcnow().strftime("%Y%m%d%H%M%S")
    unique_filename = f"{timestamp}_{file.filename}"
    temp_path = os.path.join(settings.UPLOAD_DIR, unique_filename)
    
    # Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Save uploaded file locally
    try:
        with open(temp_path, "wb") as buffer:
            shutil_copy = True
            # Read in chunks
            while content := await file.read(1024 * 1024):
                buffer.write(content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    # Validate CSV and parse schema
    try:
        metadata = validate_csv(temp_path)
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=400, detail=f"CSV validation failed: {str(e)}")

    # Upload to storage provider (GCS / Local unified)
    final_path = storage_provider.upload_file(temp_path, unique_filename)
    
    # Create DB record
    db_dataset = models.Dataset(
        filename=unique_filename,
        file_path=final_path,
        row_count=metadata["row_count"],
        column_count=metadata["column_count"],
        columns_json=json.dumps(metadata["columns"])
    )
    db.add(db_dataset)
    db.commit()
    db.refresh(db_dataset)
    
    # Prepare response
    return schemas.DatasetResponse(
        id=db_dataset.id,
        filename=db_dataset.filename,
        row_count=db_dataset.row_count,
        column_count=db_dataset.column_count,
        columns=metadata["columns"],
        created_at=db_dataset.created_at
    )

@app.get("/api/datasets", response_model=List[schemas.DatasetResponse])
def list_datasets(db: Session = Depends(get_db)):
    datasets = db.query(models.Dataset).order_by(models.Dataset.created_at.desc()).all()
    results = []
    for d in datasets:
        columns = json.loads(d.columns_json)
        results.append(schemas.DatasetResponse(
            id=d.id,
            filename=d.filename,
            row_count=d.row_count,
            column_count=d.column_count,
            columns=columns,
            created_at=d.created_at
        ))
    return results

@app.get("/api/datasets/{id}/preview", response_model=schemas.DatasetPreviewResponse)
def get_dataset_preview(id: str, db: Session = Depends(get_db)):
    dataset = db.query(models.Dataset).filter(models.Dataset.id == id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
        
    local_path = storage_provider.get_file_path(dataset.filename, folder="uploads")
    if not os.path.exists(local_path):
        local_path = dataset.file_path
        
    try:
        metadata = validate_csv(local_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read dataset file: {str(e)}")

    columns_list = [{"name": name, "type": dtype} for name, dtype in metadata["columns"].items()]
    
    return schemas.DatasetPreviewResponse(
        id=dataset.id,
        filename=dataset.filename,
        row_count=dataset.row_count,
        column_count=dataset.column_count,
        columns=columns_list,
        preview_rows=metadata["preview_rows"]
    )

@app.post("/api/pipelines/run", response_model=schemas.PipelineRunResponse)
def create_pipeline_run(
    payload: schemas.PipelineRunCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    dataset = db.query(models.Dataset).filter(models.Dataset.id == payload.dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    # Validate target column exists in columns
    columns = json.loads(dataset.columns_json)
    if payload.target_column not in columns:
        raise HTTPException(status_code=400, detail=f"Target column '{payload.target_column}' does not exist in dataset.")

    # Validate target column types align with prediction task
    target_type = columns[payload.target_column]
    if payload.prediction_type == "regression" and target_type == "categorical":
         raise HTTPException(
             status_code=400,
             detail=f"Target column '{payload.target_column}' is categorical. Regression is only supported on numerical columns."
         )

    # Insert pending PipelineRun
    run = models.PipelineRun(
        dataset_id=payload.dataset_id,
        target_column=payload.target_column,
        prediction_type=payload.prediction_type,
        model_type=payload.model_type,
        status="pending"
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    # Dispatch training in background
    background_tasks.add_task(train_pipeline_task, run.id)

    return schemas.PipelineRunResponse(
        id=run.id,
        dataset_id=run.dataset_id,
        target_column=run.target_column,
        prediction_type=run.prediction_type,
        model_type=run.model_type,
        status=run.status,
        created_at=run.created_at
    )

@app.get("/api/pipelines", response_model=List[schemas.PipelineRunResponse])
def list_pipelines(db: Session = Depends(get_db)):
    runs = db.query(models.PipelineRun).order_by(models.PipelineRun.created_at.desc()).all()
    results = []
    for r in runs:
        metrics = None
        if r.metrics_json:
            metrics = json.loads(r.metrics_json).get("metrics")
        feature_importance = json.loads(r.feature_importance_json) if r.feature_importance_json else None
        
        results.append(schemas.PipelineRunResponse(
            id=r.id,
            dataset_id=r.dataset_id,
            target_column=r.target_column,
            prediction_type=r.prediction_type,
            model_type=r.model_type,
            status=r.status,
            metrics=metrics,
            feature_importance=feature_importance,
            model_path=r.model_path,
            error_message=r.error_message,
            created_at=r.created_at,
            completed_at=r.completed_at
        ))
    return results

@app.get("/api/pipelines/{id}")
def get_pipeline_details(id: str, db: Session = Depends(get_db)):
    """Extended endpoint to get detailed metrics, importances, and test predictions."""
    r = db.query(models.PipelineRun).filter(models.PipelineRun.id == id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Pipeline run not found.")

    metrics = None
    test_predictions = []
    if r.metrics_json:
        data = json.loads(r.metrics_json)
        metrics = data.get("metrics")
        test_predictions = data.get("test_predictions", [])

    feature_importance = json.loads(r.feature_importance_json) if r.feature_importance_json else None

    # Load dataset schema to offer inference fields in frontend
    dataset = db.query(models.Dataset).filter(models.Dataset.id == r.dataset_id).first()
    dataset_columns = {}
    if dataset:
        dataset_columns = json.loads(dataset.columns_json)

    return {
        "id": r.id,
        "dataset_id": r.dataset_id,
        "target_column": r.target_column,
        "prediction_type": r.prediction_type,
        "model_type": r.model_type,
        "status": r.status,
        "metrics": metrics,
        "test_predictions": test_predictions,
        "feature_importance": feature_importance,
        "model_path": r.model_path,
        "error_message": r.error_message,
        "created_at": r.created_at,
        "completed_at": r.completed_at,
        "dataset_columns": dataset_columns
    }

@app.post("/api/pipelines/{id}/predict", response_model=schemas.PredictionResponse)
def run_model_inference(
    id: str,
    payload: schemas.PredictionRequest,
    db: Session = Depends(get_db)
):
    run = db.query(models.PipelineRun).filter(models.PipelineRun.id == id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Pipeline run not found.")
    if run.status != "completed":
        raise HTTPException(status_code=400, detail="Pipeline model is not trained yet.")

    local_model_path = storage_provider.get_file_path(run.model_path, folder="models")
    if not os.path.exists(local_model_path):
        # Failover to local default location
        local_model_path = os.path.join(settings.MODEL_DIR, run.model_path)

    try:
        predicted_value, confidence = predict_on_new_data(local_model_path, payload.input_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model prediction failed: {str(e)}")

    # Save prediction history record
    db_pred = models.Prediction(
        pipeline_id=id,
        input_data_json=json.dumps(payload.input_data),
        predicted_value=predicted_value,
        confidence=confidence
    )
    db.add(db_pred)
    db.commit()
    db.refresh(db_pred)

    return schemas.PredictionResponse(
        id=db_pred.id,
        pipeline_id=db_pred.pipeline_id,
        predicted_value=db_pred.predicted_value,
        confidence=db_pred.confidence,
        created_at=db_pred.created_at
    )

@app.get("/api/dashboard/stats", response_model=schemas.DashboardStatsResponse)
def get_dashboard_statistics(db: Session = Depends(get_db)):
    total_datasets = db.query(models.Dataset).count()
    total_pipelines = db.query(models.PipelineRun).count()
    total_predictions = db.query(models.Prediction).count()

    # Get recent pipeline runs (limit 5)
    recent_runs_db = db.query(models.PipelineRun).order_by(models.PipelineRun.created_at.desc()).limit(5).all()
    recent_runs = []
    for r in recent_runs_db:
        metrics = None
        if r.metrics_json:
            metrics = json.loads(r.metrics_json).get("metrics")
        recent_runs.append(schemas.PipelineRunResponse(
            id=r.id,
            dataset_id=r.dataset_id,
            target_column=r.target_column,
            prediction_type=r.prediction_type,
            model_type=r.model_type,
            status=r.status,
            metrics=metrics,
            model_path=r.model_path,
            error_message=r.error_message,
            created_at=r.created_at,
            completed_at=r.completed_at
        ))

    # Calculate model performances average metrics for display
    # We load all completed pipeline runs and extract f1 (classification) or r2 (regression)
    completed_runs = db.query(models.PipelineRun).filter(models.PipelineRun.status == "completed").all()
    model_performances = []
    for r in completed_runs:
        if r.metrics_json:
            try:
                data = json.loads(r.metrics_json)
                metrics = data.get("metrics", {})
                if r.prediction_type == "classification" and "f1" in metrics:
                    model_performances.append(schemas.ModelPerformanceStat(
                        model_type=r.model_type,
                        prediction_type=r.prediction_type,
                        metric_name="F1 Score",
                        metric_value=metrics["f1"]
                    ))
                elif r.prediction_type == "regression" and "r2" in metrics:
                    model_performances.append(schemas.ModelPerformanceStat(
                        model_type=r.model_type,
                        prediction_type=r.prediction_type,
                        metric_name="R² Score",
                        metric_value=metrics["r2"]
                    ))
            except Exception:
                pass

    return schemas.DashboardStatsResponse(
        total_datasets=total_datasets,
        total_pipelines=total_pipelines,
        total_predictions=total_predictions,
        recent_runs=recent_runs,
        model_performances=model_performances
    )
