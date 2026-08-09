import os
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, List

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    mean_absolute_error, root_mean_squared_error, r2_score
)

def validate_csv(file_path: str) -> Dict[str, Any]:
    """Loads a CSV file and validates it. Returns summary metadata or raises ValueError."""
    if not os.path.exists(file_path):
        raise ValueError(f"File not found: {file_path}")
        
    try:
        # Read a small portion to check validity and speed up response
        df_preview = pd.read_csv(file_path, nrows=5)
    except Exception as e:
        raise ValueError(f"Invalid CSV file format: {str(e)}")

    if df_preview.empty:
        raise ValueError("The uploaded CSV file is empty.")

    # Read the full dataset for stats
    df = pd.read_csv(file_path)
    
    # Calculate row and column counts
    row_count = len(df)
    column_count = len(df.columns)
    
    # Map columns to JSON-serializable types (numeric or categorical)
    columns_info = {}
    for col in df.columns:
        dtype = str(df[col].dtype)
        if df[col].dtype in ['int64', 'float64']:
            columns_info[col] = "numeric"
        else:
            columns_info[col] = "categorical"

    return {
        "row_count": row_count,
        "column_count": column_count,
        "columns": columns_info,
        "preview_rows": df.head(10).replace({np.nan: None}).to_dict(orient="records")
    }

def train_pipeline(
    file_path: str,
    target_column: str,
    prediction_type: str,
    model_type: str,
    model_save_path: str
) -> Tuple[Dict[str, float], Dict[str, float], List[Dict[str, Any]]]:
    """Runs preprocessing, train/test split, model training, evaluation, and saves the trained pipeline."""
    # 1. Load data
    df = pd.read_csv(file_path)
    
    if target_column not in df.columns:
        raise ValueError(f"Target column '{target_column}' not found in dataset.")

    # 2. Duplicate detection and removal
    initial_rows = len(df)
    df = df.drop_duplicates()
    print(f"Dropped {initial_rows - len(df)} duplicate rows.")

    # 3. Handle missing values in target column (drop rows with missing targets)
    df = df.dropna(subset=[target_column])
    if len(df) < 5:
        raise ValueError("Too few rows remaining after dropping duplicates and missing targets (minimum 5 required).")

    # 4. Separate X and y
    y = df[target_column]
    X = df.drop(columns=[target_column])

    # Detect numerical and categorical columns
    num_cols = X.select_dtypes(include=['int64', 'float64']).columns.tolist()
    cat_cols = X.select_dtypes(include=['object', 'category', 'bool']).columns.tolist()

    # 5. Train/Test split
    # Stratify for classification if classes are balanced and have enough counts
    stratify = y if prediction_type == "classification" and y.value_counts().min() > 1 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=stratify
    )

    # 6. Create Transformers
    transformers = []
    
    if num_cols:
        num_transformer = Pipeline(steps=[
            ('imputer', SimpleImputer(strategy='median')),
            ('scaler', StandardScaler())
        ])
        transformers.append(('num', num_transformer, num_cols))
        
    if cat_cols:
        cat_transformer = Pipeline(steps=[
            ('imputer', SimpleImputer(strategy='most_frequent')),
            ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
        ])
        transformers.append(('cat', cat_transformer, cat_cols))

    preprocessor = ColumnTransformer(
        transformers=transformers,
        remainder='drop' # Drop any columns not processed
    )

    # 7. Select Estimator
    if prediction_type == "classification":
        if model_type == "logistic_regression":
            model = LogisticRegression(max_iter=1000, random_state=42)
        elif model_type == "random_forest_classifier":
            model = RandomForestClassifier(n_estimators=100, random_state=42)
        else:
            raise ValueError(f"Unknown classification model type: {model_type}")
    elif prediction_type == "regression":
        if model_type == "linear_regression":
            model = LinearRegression()
        elif model_type == "random_forest_regressor":
            model = RandomForestRegressor(n_estimators=100, random_state=42)
        else:
            raise ValueError(f"Unknown regression model type: {model_type}")
    else:
        raise ValueError(f"Unknown prediction type: {prediction_type}")

    # 8. Assemble Full Pipeline
    pipeline = Pipeline(steps=[
        ('preprocessor', preprocessor),
        ('estimator', model)
    ])

    # 9. Fit model
    pipeline.fit(X_train, y_train)

    # 10. Evaluate model
    y_pred = pipeline.predict(X_test)
    metrics = {}

    if prediction_type == "classification":
        # Calculate metrics using weighted average to support arbitrary string/numeric labels
        metrics["accuracy"] = float(accuracy_score(y_test, y_pred))
        metrics["precision"] = float(precision_score(y_test, y_pred, average='weighted', zero_division=0))
        metrics["recall"] = float(recall_score(y_test, y_pred, average='weighted', zero_division=0))
        metrics["f1"] = float(f1_score(y_test, y_pred, average='weighted', zero_division=0))
    else:
        # Calculate regression metrics
        metrics["mae"] = float(mean_absolute_error(y_test, y_pred))
        metrics["rmse"] = float(root_mean_squared_error(y_test, y_pred))
        metrics["r2"] = float(r2_score(y_test, y_pred))

    # Construct test predictions for charts (limit to first 100 for display performance)
    test_preds_list = []
    for act, pred in zip(list(y_test)[:100], list(y_pred)[:100]):
        test_preds_list.append({
            "actual": float(act) if isinstance(act, (int, float, np.number)) and not isinstance(act, bool) else str(act),
            "predicted": float(pred) if isinstance(pred, (int, float, np.number)) and not isinstance(pred, bool) else str(pred)
        })

    # 11. Extract Feature Importance
    feature_importance = {}
    try:
        # Get feature names from preprocessor
        feature_names = []
        if num_cols:
            feature_names.extend(num_cols)
        if cat_cols:
            onehot_encoder = preprocessor.named_transformers_['cat'].named_steps['onehot']
            encoded_cat_names = onehot_encoder.get_feature_names_out(cat_cols)
            feature_names.extend(encoded_cat_names)
            
        estimator = pipeline.named_steps['estimator']
        
        importances = []
        if hasattr(estimator, 'feature_importances_'):
            importances = estimator.feature_importances_
        elif hasattr(estimator, 'coef_'):
            # For multi-class logistic regression, coef_ is (n_classes, n_features).
            # We will take the average absolute coefficient per feature.
            if len(estimator.coef_.shape) > 1:
                importances = np.mean(np.abs(estimator.coef_), axis=0)
            else:
                importances = np.abs(estimator.coef_)
        
        if len(importances) == len(feature_names):
            # Normalize importances so they sum to 1.0 (or just relative scale)
            total_imp = np.sum(importances) if np.sum(importances) > 0 else 1.0
            normalized_importances = importances / total_imp
            for name, imp in zip(feature_names, normalized_importances):
                feature_importance[name] = float(imp)
                
            # Sort descending
            feature_importance = dict(sorted(feature_importance.items(), key=lambda x: x[1], reverse=True))
    except Exception as e:
        print(f"Warning: Could not calculate feature importance: {e}")
        # Fallback to empty dict or raw numeric indexes if names match failed
        feature_importance = {}

    # 12. Save full pipeline and preprocessing info
    dir_name = os.path.dirname(model_save_path)
    if dir_name:
        os.makedirs(dir_name, exist_ok=True)
    model_bundle = {
        "pipeline": pipeline,
        "prediction_type": prediction_type,
        "target_column": target_column,
        "features": {
            "num_cols": num_cols,
            "cat_cols": cat_cols
        }
    }
    joblib.dump(model_bundle, model_save_path)

    return metrics, feature_importance, test_preds_list

def predict_on_new_data(model_path: str, input_row: Dict[str, Any]) -> Tuple[str, float | None]:
    """Loads a trained model pipeline and makes prediction on a single JSON input row."""
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Trained model not found at {model_path}")

    model_bundle = joblib.load(model_path)
    pipeline = model_bundle["pipeline"]
    prediction_type = model_bundle["prediction_type"]

    # Convert single dictionary row to DataFrame
    df_input = pd.DataFrame([input_row])

    # Ensure all required features exist in the DataFrame
    # (Preprocessors are robust but scikit-learn requires column keys to match training input)
    num_cols = model_bundle["features"]["num_cols"]
    cat_cols = model_bundle["features"]["cat_cols"]
    all_features = num_cols + cat_cols
    
    for col in all_features:
        if col not in df_input.columns:
            df_input[col] = np.nan

    # Align columns in the same order
    df_input = df_input[all_features]

    # Predict
    prediction = pipeline.predict(df_input)[0]
    
    confidence = None
    if prediction_type == "classification" and hasattr(pipeline, "predict_proba"):
        try:
            probabilities = pipeline.predict_proba(df_input)[0]
            # Match probability to predicted class
            classes = pipeline.classes_
            pred_idx = np.where(classes == prediction)[0]
            if len(pred_idx) > 0:
                confidence = float(probabilities[pred_idx[0]])
        except Exception as e:
            print(f"Warning: Could not calculate prediction confidence: {e}")

    # Return string representation of predicted value
    if isinstance(prediction, (np.integer, np.floating)):
        predicted_value = str(float(prediction)) if isinstance(prediction, np.floating) else str(int(prediction))
    else:
        predicted_value = str(prediction)

    return predicted_value, confidence
