import datetime
import uuid
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship

from app.db import Base

def generate_uuid():
    return str(uuid.uuid4())

class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(String, primary_key=True, default=generate_uuid)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    row_count = Column(Integer, nullable=False)
    column_count = Column(Integer, nullable=False)
    columns_json = Column(Text, nullable=False)  # JSON representation of column names and types
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    pipelines = relationship("PipelineRun", back_populates="dataset", cascade="all, delete-orphan")

class PipelineRun(Base):
    __tablename__ = "pipeline_runs"

    id = Column(String, primary_key=True, default=generate_uuid)
    dataset_id = Column(String, ForeignKey("datasets.id"), nullable=False)
    target_column = Column(String, nullable=False)
    prediction_type = Column(String, nullable=False)  # "classification" or "regression"
    model_type = Column(String, nullable=False)  # "logistic_regression", "random_forest_classifier", "linear_regression", "random_forest_regressor"
    status = Column(String, nullable=False, default="pending")  # "pending", "preprocessing", "training", "evaluating", "completed", "failed"
    metrics_json = Column(Text, nullable=True)  # JSON representation of validation metrics
    feature_importance_json = Column(Text, nullable=True)  # JSON feature importances
    model_path = Column(String, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    dataset = relationship("Dataset", back_populates="pipelines")
    predictions = relationship("Prediction", back_populates="pipeline", cascade="all, delete-orphan")

class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(String, primary_key=True, default=generate_uuid)
    pipeline_id = Column(String, ForeignKey("pipeline_runs.id"), nullable=False)
    input_data_json = Column(Text, nullable=False)  # JSON representation of raw input features
    predicted_value = Column(String, nullable=False)  # Predicted class or numeric value
    confidence = Column(Float, nullable=True)  # Probability for classification
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    pipeline = relationship("PipelineRun", back_populates="predictions")
