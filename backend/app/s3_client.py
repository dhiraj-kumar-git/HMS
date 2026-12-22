import logging
import os
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)

S3_ENDPOINT_URL = os.getenv('S3_ENDPOINT_URL', 'http://localstack:4566')
AWS_ACCESS_KEY_ID = os.getenv('AWS_ACCESS_KEY_ID', 'test')
AWS_SECRET_ACCESS_KEY = os.getenv('AWS_SECRET_ACCESS_KEY', 'test')
AWS_REGION = os.getenv('AWS_REGION', 'us-east-1')
BUCKET = os.getenv('S3_BUCKET', 'hms-lab-reports')

# Override region to us-east-1 for local MinIO/localhost endpoints to prevent 403 region mismatches.
# MinIO always treats the region as us-east-1 unless explicitly configured otherwise.
effective_region = AWS_REGION
if any(local_k in S3_ENDPOINT_URL.lower() for local_k in ['localhost', '127.0.0.1', 'minio']):
    effective_region = 'us-east-1'

_CLIENT_CONFIG = Config(
    s3={'addressing_style': 'path'},
    signature_version='s3v4',
    request_checksum_calculation='when_required'
)

# Primary S3 client — used for all bucket-management and proxied object operations.
s3 = boto3.client(
    's3',
    endpoint_url=S3_ENDPOINT_URL,
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=effective_region,
    config=_CLIENT_CONFIG
)

logger.info("[S3] Operations endpoint: %s (region: %s)", S3_ENDPOINT_URL, effective_region)


# ---------------------------------------------------------------------------
# Bucket initialisation — runs once at app startup
# ---------------------------------------------------------------------------

def _ensure_bucket():
    """Create the bucket if it does not exist.

    Note: MinIO's newer versions do not implement the S3 PutBucketCors API.
    CORS is instead configured globally via the MINIO_API_CORS_ALLOW_ORIGIN
    environment variable in docker-compose.yml, which handles browser preflight
    requests at the server level.
    """
    try:
        s3.create_bucket(Bucket=BUCKET)
        logger.info("[S3] Bucket '%s' created successfully.", BUCKET)
    except ClientError as e:
        code = e.response.get('Error', {}).get('Code', '')
        if code not in ('BucketAlreadyOwnedByYou', 'BucketAlreadyExists'):
            logger.warning("[S3] Could not create bucket '%s': %s", BUCKET, e)
    except Exception as e:
        logger.warning("[S3] Could not create bucket '%s': %s", BUCKET, e)


_ensure_bucket()
