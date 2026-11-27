import os
import re
import uuid
import logging
from datetime import datetime
from typing import Optional, Tuple, Dict, Any, BinaryIO
import boto3
from botocore.exceptions import ClientError, BotoCoreError
from botocore.client import Config

from app.core.config import settings

logger = logging.getLogger("cloudvault.s3")


class S3Service:
    def __init__(self):
        self.bucket_name = settings.AWS_S3_BUCKET_NAME
        self.region = settings.AWS_REGION
        self.endpoint_url = settings.AWS_S3_ENDPOINT_URL or None
        self.is_configured = bool(
            settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY and self.bucket_name
        )
        self._client = None
        self._ensure_local_storage_dir()

    def _ensure_local_storage_dir(self):
        """Ensure local directory exists for offline/test storage fallback."""
        os.makedirs(settings.LOCAL_STORAGE_DIR, exist_ok=True)

    @property
    def client(self):
        """Lazy initialization of boto3 client."""
        if self._client is None and self.is_configured:
            try:
                self._client = boto3.client(
                    "s3",
                    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                    region_name=self.region,
                    endpoint_url=self.endpoint_url,
                    config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"})
                )
            except Exception as e:
                logger.error(f"Failed to initialize Boto3 S3 client: {e}")
                self._client = None
        return self._client

    def generate_s3_key(self, user_id: int, original_filename: str) -> Tuple[str, str]:
        """
        Generate a unique, randomized, and sanitized S3 key.
        Prevents key collisions and directory traversal attacks.
        Returns: (s3_key, stored_filename)
        """
        clean_name = re.sub(r'[^a-zA-Z0-9_.-]', '_', original_filename)
        name, ext = os.path.splitext(clean_name)
        if not ext and "." in original_filename:
            ext = "." + original_filename.rsplit(".", 1)[-1]
        
        file_uuid = str(uuid.uuid4())
        stored_filename = f"{file_uuid}{ext.lower()}"
        now = datetime.utcnow()
        s3_key = f"users/{user_id}/{now.year}/{now.month:02d}/{stored_filename}"
        return s3_key, stored_filename

    def upload_file(
        self,
        file_obj: BinaryIO,
        s3_key: str,
        content_type: str,
        metadata: Optional[Dict[str, str]] = None
    ) -> bool:
        """Upload file stream to AWS S3 or fallback to local storage."""
        meta = metadata or {}
        
        if self.client:
            try:
                file_obj.seek(0)
                extra_args = {
                    "ContentType": content_type,
                    "Metadata": {k: str(v) for k, v in meta.items()},
                    "ServerSideEncryption": "AES256",  # Server-side encryption at rest
                }
                self.client.upload_fileobj(
                    Fileobj=file_obj,
                    Bucket=self.bucket_name,
                    Key=s3_key,
                    ExtraArgs=extra_args
                )
                logger.info(f"Successfully uploaded {s3_key} to AWS S3 bucket {self.bucket_name}")
                return True
            except (ClientError, BotoCoreError) as e:
                logger.error(f"AWS S3 upload error for {s3_key}: {e}")
                raise RuntimeError(f"Cloud storage upload error: {str(e)}")

        # Fallback local disk simulation for offline/local testing
        local_path = os.path.join(settings.LOCAL_STORAGE_DIR, s3_key.replace("/", os.sep))
        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        file_obj.seek(0)
        with open(local_path, "wb") as f:
            f.write(file_obj.read())
        logger.info(f"Stored {s3_key} in local storage simulation: {local_path}")
        return True

    def generate_presigned_download_url(
        self,
        s3_key: str,
        original_filename: str,
        expiration: int = 3600
    ) -> str:
        """
        Generate a secure presigned URL for downloading or viewing a file.
        Uses Content-Disposition: attachment; filename="..." for safe client downloads.
        """
        safe_filename = re.sub(r'["\r\n]', '', original_filename)
        content_disposition = f'attachment; filename="{safe_filename}"'

        if self.client:
            try:
                url = self.client.generate_presigned_url(
                    ClientMethod="get_object",
                    Params={
                        "Bucket": self.bucket_name,
                        "Key": s3_key,
                        "ResponseContentDisposition": content_disposition
                    },
                    ExpiresIn=expiration
                )
                return url
            except (ClientError, BotoCoreError) as e:
                logger.error(f"Failed to generate presigned download URL for {s3_key}: {e}")
                # Fall through to proxy link
        
        # Local or proxy URL
        return f"{settings.API_V1_STR}/files/raw-stream?key={s3_key}"

    def generate_presigned_view_url(
        self,
        s3_key: str,
        content_type: str,
        expiration: int = 3600
    ) -> str:
        """
        Generate a secure presigned URL for viewing a file inline (e.g. previewing PDF, image).
        """
        if self.client:
            try:
                url = self.client.generate_presigned_url(
                    ClientMethod="get_object",
                    Params={
                        "Bucket": self.bucket_name,
                        "Key": s3_key,
                        "ResponseContentType": content_type,
                        "ResponseContentDisposition": "inline"
                    },
                    ExpiresIn=expiration
                )
                return url
            except (ClientError, BotoCoreError) as e:
                logger.error(f"Failed to generate presigned view URL for {s3_key}: {e}")

        return f"{settings.API_V1_STR}/files/raw-stream?key={s3_key}&inline=true"

    def delete_file(self, s3_key: str) -> bool:
        """Delete object from S3 or local simulation."""
        if self.client:
            try:
                self.client.delete_object(Bucket=self.bucket_name, Key=s3_key)
                logger.info(f"Deleted {s3_key} from AWS S3")
                return True
            except (ClientError, BotoCoreError) as e:
                logger.error(f"Failed to delete S3 object {s3_key}: {e}")
                return False

        local_path = os.path.join(settings.LOCAL_STORAGE_DIR, s3_key.replace("/", os.sep))
        if os.path.exists(local_path):
            os.remove(local_path)
            logger.info(f"Deleted local simulated file: {local_path}")
            return True
        return False

    def get_file_content(self, s3_key: str) -> Optional[bytes]:
        """Fetch raw bytes for previewing text/code files or streaming."""
        if self.client:
            try:
                response = self.client.get_object(Bucket=self.bucket_name, Key=s3_key)
                return response["Body"].read()
            except (ClientError, BotoCoreError) as e:
                logger.error(f"Failed to fetch object {s3_key} from S3: {e}")
                return None

        local_path = os.path.join(settings.LOCAL_STORAGE_DIR, s3_key.replace("/", os.sep))
        if os.path.exists(local_path):
            with open(local_path, "rb") as f:
                return f.read()
        return None

    def check_connection(self) -> Dict[str, Any]:
        """Verify S3 connectivity and bucket status."""
        if not self.is_configured:
            return {
                "status": "offline_mode",
                "message": "AWS S3 credentials not provided. Running in high-fidelity local storage mode.",
                "bucket": self.bucket_name,
                "region": self.region,
                "active": True
            }

        if not self.client:
            return {
                "status": "error",
                "message": "Boto3 client initialization failed.",
                "bucket": self.bucket_name,
                "active": False
            }

        try:
            self.client.head_bucket(Bucket=self.bucket_name)
            return {
                "status": "connected",
                "message": f"Successfully connected to AWS S3 bucket '{self.bucket_name}'.",
                "bucket": self.bucket_name,
                "region": self.region,
                "active": True
            }
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            return {
                "status": "error",
                "code": error_code,
                "message": f"AWS S3 HeadBucket returned {error_code}: {str(e)}",
                "bucket": self.bucket_name,
                "region": self.region,
                "active": False
            }


s3_service = S3Service()
