import os
import unittest
import pandas as pd
import numpy as np

from app.ml.pipeline import validate_csv, train_pipeline, predict_on_new_data

class TestMLPipeline(unittest.TestCase):
    def setUp(self):
        # Create a mock CSV dataset
        self.test_csv_path = "test_dataset.csv"
        self.model_save_path = "test_model.joblib"
        
        # 20 rows of mock data with classification target 'target' and regression target 'value'
        data = {
            "age": [25, 30, np.nan, 45, 50, 23, 35, 40, 28, 55, 25, 30, 45, 18, 62, 41, 33, 29, 36, 50],
            "income": [50000, 60000, 75000, np.nan, 120000, 48000, 65000, 80000, 55000, 150000, 50000, 60000, np.nan, 30000, 110000, 85000, 70000, 58000, 72000, 120000],
            "city": ["New York", "Paris", "New York", "London", "Paris", "London", "New York", "Paris", "London", "Paris", "New York", "Paris", "London", "London", "Paris", "New York", "Paris", "London", "New York", "Paris"],
            "target": ["Yes", "No", "Yes", "No", "Yes", "No", "No", "Yes", "No", "Yes", "Yes", "No", "No", "No", "Yes", "Yes", "No", "No", "Yes", "Yes"],
            "value": [10.5, 12.0, 14.5, 18.0, 20.5, 9.0, 13.0, 16.5, 11.0, 25.0, 10.5, 12.0, 18.0, 7.5, 21.0, 17.5, 12.5, 11.5, 13.5, 20.5] # Includes duplicates
        }
        
        df = pd.DataFrame(data)
        df.to_csv(self.test_csv_path, index=False)

    def tearDown(self):
        # Clean up files
        if os.path.exists(self.test_csv_path):
            os.remove(self.test_csv_path)
        if os.path.exists(self.model_save_path):
            os.remove(self.model_save_path)

    def test_csv_validation(self):
        metadata = validate_csv(self.test_csv_path)
        self.assertEqual(metadata["row_count"], 20)
        self.assertEqual(metadata["column_count"], 5)
        self.assertIn("age", metadata["columns"])
        self.assertEqual(metadata["columns"]["age"], "numeric")
        self.assertEqual(metadata["columns"]["city"], "categorical")
        self.assertEqual(len(metadata["preview_rows"]), 10)

    def test_classification_training(self):
        metrics, importances, test_preds = train_pipeline(
            file_path=self.test_csv_path,
            target_column="target",
            prediction_type="classification",
            model_type="logistic_regression",
            model_save_path=self.model_save_path
        )
        
        self.assertIn("accuracy", metrics)
        self.assertIn("f1", metrics)
        self.assertTrue(os.path.exists(self.model_save_path))
        self.assertTrue(len(importances) > 0)
        self.assertTrue(len(test_preds) > 0)

        # Test inference
        input_row = {"age": 32, "income": 62000, "city": "Paris"}
        pred, conf = predict_on_new_data(self.model_save_path, input_row)
        self.assertIn(pred, ["Yes", "No"])
        if conf is not None:
            self.assertTrue(0.0 <= conf <= 1.0)

    def test_regression_training(self):
        metrics, importances, test_preds = train_pipeline(
            file_path=self.test_csv_path,
            target_column="value",
            prediction_type="regression",
            model_type="random_forest_regressor",
            model_save_path=self.model_save_path
        )
        
        self.assertIn("mae", metrics)
        self.assertIn("r2", metrics)
        self.assertTrue(os.path.exists(self.model_save_path))
        self.assertTrue(len(importances) > 0)
        self.assertTrue(len(test_preds) > 0)

        # Test inference
        input_row = {"age": 35, "income": 70000, "city": "New York"}
        pred, conf = predict_on_new_data(self.model_save_path, input_row)
        self.assertIsNone(conf) # Regression has no confidence probability
        val = float(pred)
        self.assertTrue(5.0 <= val <= 30.0)

if __name__ == "__main__":
    unittest.main()
