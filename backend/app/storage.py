import os
import shutil
from app.config import settings

try:
    from google.cloud import storage
    gcs_available = True
except ImportError:
    gcs_available = False

class StorageProvider:
    def __init__(self):
        self.bucket_name = settings.GCS_BUCKET
        self.client = None
        if self.bucket_name and gcs_available:
            try:
                self.client = storage.Client()
            except Exception as e:
                print(f"Warning: Could not initialize Google Cloud Storage client: {e}")
                self.client = None

    def upload_file(self, local_path: str, remote_name: str) -> str:
        """Uploads a file to local storage and GCS (if configured)"""
        dest_local_path = os.path.join(settings.UPLOAD_DIR, remote_name)
        os.makedirs(os.path.dirname(dest_local_path), exist_ok=True)
        
        # Copy to the local upload directory if not already there
        if os.path.abspath(local_path) != os.path.abspath(dest_local_path):
            shutil.copy2(local_path, dest_local_path)
            
        if self.client and self.bucket_name:
            try:
                bucket = self.client.bucket(self.bucket_name)
                blob = bucket.blob(f"uploads/{remote_name}")
                blob.upload_from_filename(dest_local_path)
                print(f"Successfully uploaded {remote_name} to GCS bucket {self.bucket_name}")
            except Exception as e:
                print(f"Warning: GCS upload failed: {e}")
        
        return dest_local_path

    def upload_model(self, local_path: str, remote_name: str) -> str:
        """Uploads a trained model to GCS (if configured)"""
        dest_local_path = os.path.join(settings.MODEL_DIR, remote_name)
        os.makedirs(os.path.dirname(dest_local_path), exist_ok=True)
        
        if os.path.abspath(local_path) != os.path.abspath(dest_local_path):
            shutil.copy2(local_path, dest_local_path)

        if self.client and self.bucket_name:
            try:
                bucket = self.client.bucket(self.bucket_name)
                blob = bucket.blob(f"models/{remote_name}")
                blob.upload_from_filename(dest_local_path)
                print(f"Successfully uploaded model {remote_name} to GCS bucket {self.bucket_name}")
            except Exception as e:
                print(f"Warning: GCS model upload failed: {e}")
                
        return dest_local_path

    def get_file_path(self, filename: str, folder: str = "uploads") -> str:
        """Retrieves the local path for a file, downloading from GCS if not found locally"""
        if folder == "uploads":
            local_path = os.path.join(settings.UPLOAD_DIR, filename)
            gcs_path = f"uploads/{filename}"
        else:
            local_path = os.path.join(settings.MODEL_DIR, filename)
            gcs_path = f"models/{filename}"

        if not os.path.exists(local_path) and self.client and self.bucket_name:
            try:
                bucket = self.client.bucket(self.bucket_name)
                blob = bucket.blob(gcs_path)
                if blob.exists():
                    os.makedirs(os.path.dirname(local_path), exist_ok=True)
                    blob.download_to_filename(local_path)
                    print(f"Downloaded {filename} from GCS bucket {self.bucket_name}")
            except Exception as e:
                print(f"Warning: Could not download {filename} from GCS: {e}")
                
        return local_path

storage_provider = StorageProvider()
