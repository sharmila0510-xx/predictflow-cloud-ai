# PredictFlow — Cloud-Based AI Prediction Pipeline

PredictFlow is a modern, professional, cloud-ready SaaS platform that allows users to upload a CSV dataset, automatically parse and validate the columns, configure a machine learning task (Classification or Regression), run the preprocessing/training pipeline asynchronously, and evaluate performance (Accuracy, F1, MAE, R², Feature Importances) or run interactive inference on new rows of data.

---

## Tech Stack
- **Frontend**: React + Vite + Tailwind CSS + Recharts + Lucide React
- **Backend**: Python FastAPI + SQLAlchemy + SQLite (development)
- **ML Pipeline**: Scikit-Learn + Pandas + NumPy + Joblib
- **Cloud Architecture**: Google Cloud Run (Container compute) + Google Cloud Storage (Dataset/Model repository)

---

## Project Structure
```
predictflow/
├── backend/
│   ├── app/
│   │   ├── ml/
│   │   │   ├── __init__.py
│   │   │   └── pipeline.py      # Preprocessing, training, and predicting logic
│   │   ├── __init__.py
│   │   ├── config.py            # System configuration & directories
│   │   ├── db.py                # Database connection session manager
│   │   ├── models.py            # DB schema definitions
│   │   ├── schemas.py           # Pydantic validation schemas
│   │   ├── storage.py           # Unified local / GCS storage provider
│   │   └── main.py              # FastAPI endpoints & CORS definitions
│   ├── tests/
│   │   └── test_pipeline.py     # Pipeline unit test suite
│   └── requirements.txt         # Backend Python packages list
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard.jsx    # Stats and model performance comparison
│   │   │   ├── UploadDataset.jsx # CSV upload, preview table & columns list
│   │   │   ├── CreatePrediction.jsx # Run configurations with auto-detection
│   │   │   ├── PipelineMonitor.jsx # Real-time training progress stepper
│   │   │   ├── Results.jsx      # Metrics, feature importances, and predictions
│   │   │   ├── History.jsx      # Historical archive of pipeline runs
│   │   │   └── ThemeToggle.jsx  # Dark/Light theme manager
│   │   ├── App.jsx              # Navigation and main router container
│   │   ├── index.css            # Tailwind directives and custom scrollbar
│   │   └── main.jsx             # React DOM renderer
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
└── README.md
```

---

## Local Development Setup

### Prerequisite Check
- **Node.js**: v18+ (tested on v24.16.0)
- **Python**: v3.9+ (tested on v3.14.6)

### 1. Backend API Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Initialize a Python virtual environment:
   ```bash
   python -m venv .venv
   ```
3. Activate the virtual environment:
   - **Windows (PowerShell)**: `.venv\Scripts\Activate.ps1`
   - **macOS / Linux**: `source .venv/bin/activate`
4. Install all Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Start the FastAPI development server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   The backend will be running at `http://localhost:8000`. You can inspect the interactive OpenAPI documentation at `http://localhost:8000/docs`.

### 2. Frontend client Setup
1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install the frontend dependencies:
   ```bash
   npm install
   ```
3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   The frontend will be running at `http://localhost:5173`. Open this URL in your web browser.

---

## Testing the ML Pipeline
To verify the CSV validation, preprocessing, model training, evaluation metrics, and prediction inference, run the unit test suite:
```bash
cd backend
.venv\Scripts\python.exe -m unittest tests/test_pipeline.py
```

---

## Google Cloud Deployment

The project is structured to easily switch to cloud infrastructure when deploying.

### 1. Database (Cloud SQL / PostgreSQL)
To transition from the local SQLite database to an enterprise PostgreSQL or Cloud SQL database, set the `DATABASE_URL` environment variable:
```bash
DATABASE_URL=postgresql://<user>:<password>@<db-host>/<db-name>
```

### 2. Cloud Storage Integration
To use Google Cloud Storage (GCS) for hosting your CSV datasets and trained joblib models:
1. Create a Google Cloud Storage bucket.
2. Grant the Cloud Run service account `roles/storage.admin` access.
3. Configure the bucket name environment variable:
   ```bash
   GCS_BUCKET=your-gcs-bucket-name
   ```
The `StorageProvider` in `app/storage.py` will automatically sync uploads and models to your GCS bucket, bypassing local storage.

### 3. Deploying to Google Cloud Run

We can containerize and deploy both the backend and frontend to Google Cloud Run.

#### Backend Dockerfile (`backend/Dockerfile`)
Create a Dockerfile in `backend/` with the following content:
```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8080

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
```

#### Deploy Backend:
```bash
cd backend
gcloud run deploy predictflow-backend \
    --source . \
    --region us-central1 \
    --allow-unauthenticated \
    --set-env-vars DATABASE_URL=your_db_connection_url,GCS_BUCKET=your_bucket_name
```

#### Frontend Dockerfile (`frontend/Dockerfile`)
For production deployment, Vite static assets should be compiled and served using an Nginx container.

Create `frontend/nginx.conf`:
```nginx
server {
    listen 80;
    
    location / {
        root /usr/share/nginx/html;
        index index.html index.htm;
        try_files $uri $uri/ /index.html;
    }
    
    # Proxy API requests to backend
    location /api/ {
        proxy_pass http://predictflow-backend-run-url;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Create `frontend/Dockerfile`:
```dockerfile
# Step 1: Build static files
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Step 2: Serve using Nginx
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### Deploy Frontend:
```bash
cd frontend
gcloud run deploy predictflow-frontend \
    --source . \
    --region us-central1 \
    --allow-unauthenticated
```
