# AWS S3 Setup & Security Architecture Guide for CloudVault

This guide provides instructions for configuring Amazon Web Services (AWS) Simple Storage Service (S3) and Identity and Access Management (IAM) for **CloudVault** in compliance with the **Principle of Least Privilege (PoLP)** and zero-trust storage standards.

---

## 1. AWS S3 Bucket Creation

1. Sign in to the [AWS Management Console](https://console.aws.amazon.com/s3/).
2. Navigate to **S3** and click **Create bucket**.
3. Choose a globally unique name: e.g., `cloudvault-prod-storage-2026`.
4. Select your preferred AWS Region (e.g., `us-east-1` or `eu-west-1`).

### Bucket Security Settings

* **Block Public Access (Bucket Settings)**: 
  * Ensure **Block *all* public access** is **checked (ENABLED)**.
  * *CloudVault never serves files directly through public bucket URLs.* All file views and downloads use HMAC-SHA256 authenticated Presigned URLs generated dynamically by the backend.
* **Bucket Versioning**: Enabled (recommended for file version recovery).
* **Default Encryption**:
  * Encryption type: **Server-side encryption with Amazon S3 managed keys (SSE-S3)** or **AWS KMS**.
  * Bucket Key: Enabled.

---

## 2. Cross-Origin Resource Sharing (CORS) Policy

To allow browsers to download and preview files directly from S3 via presigned URLs without CORS errors, configure the bucket CORS policy:

In **Bucket** > **Permissions** > **Cross-origin resource sharing (CORS)**, paste:

```json
[
  {
    "AllowedHeaders": [
      "*"
    ],
    "AllowedMethods": [
      "GET",
      "PUT",
      "HEAD"
    ],
    "AllowedOrigins": [
      "http://localhost:5173",
      "http://localhost:3000",
      "https://your-cloudvault-domain.com"
    ],
    "ExposeHeaders": [
      "ETag",
      "Content-Type",
      "Content-Length",
      "Content-Disposition"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

---

## 3. IAM Least Privilege Policy

Create a dedicated IAM user or IAM role (if deployed on EC2 / ECS / EKS) for CloudVault. **Do not use AWS root credentials or administrator credentials.**

### IAM Policy JSON: `CloudVaultS3LeastPrivilegePolicy`

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowBucketLevelOperations",
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket",
        "s3:GetBucketLocation",
        "s3:HeadBucket"
      ],
      "Resource": "arn:aws:s3:::cloudvault-secure-storage-bucket"
    },
    {
      "Sid": "AllowObjectOperationsInUserNamespace",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:GetObjectVersion",
        "s3:DeleteObjectVersion"
      ],
      "Resource": "arn:aws:s3:::cloudvault-secure-storage-bucket/users/*"
    }
  ]
}
```

### Key Security Guardrails Enforced:
1. **Namespace Isolation**: The backend IAM credentials can only read and write inside the `users/*` prefix.
2. **No Bucket Deletion Rights**: The policy explicitly denies `s3:DeleteBucket`, preventing accidental or malicious infrastructure destruction.
3. **No IAM/Permission Alteration**: The service user cannot alter bucket ACLs or IAM policies.

---

## 4. Presigned URL Architecture & Mechanics

```
  +------------------+         1. Request Download/Preview         +--------------------+
  |                  | -----------------------------------------> |                    |
  |  Frontend Client |                                            | CloudVault Backend |
  |  (React/Browser) | <----------------------------------------- |     (FastAPI)      |
  |                  |      2. Return Short-Lived Presigned URL   +--------------------+
  +------------------+            (e.g., 60-min expiration)                 |
          |                                                                 |
          | 3. Direct GET Request with Signature Query Params               | 2a. Sign URL
          v                                                                 v
  +------------------------------------------------------------------------------------+
  |                                   Amazon S3 Bucket                                 |
  |                      (Encrypted at rest with SSE-S3 AES-256)                      |
  +------------------------------------------------------------------------------------+
```

### How CloudVault Protects File Operations:
1. **Content-Disposition Sandboxing**:
   - Downloads specify `ResponseContentDisposition='attachment; filename="sanitized.ext"'`.
   - Previews specify `ResponseContentDisposition='inline'`.
   - Prevents malicious HTML or SVG file uploads from executing stored XSS in the user's primary domain session.
2. **Randomized S3 Object Keys**:
   - Format: `users/{user_id}/{year}/{month}/{uuid}.{ext}`
   - Prevents directory traversal (`../`), object key guessing, or file overwrites.
3. **Audit Trail**:
   - Every file download, preview, upload, and link generation is logged in PostgreSQL `activity_logs`.

---

## 5. Local Development & S3 Emulation Mode

CloudVault includes automatic high-fidelity storage fallback for local testing:
- If `AWS_ACCESS_KEY_ID` is left empty, CloudVault functions in **local offline emulation mode**, storing objects safely in `storage_bucket/` and serving signed stream endpoints.
- If using **MinIO** or **LocalStack**, simply specify:
  ```env
  AWS_ACCESS_KEY_ID=minioadmin
  AWS_SECRET_ACCESS_KEY=minioadminpassword
  AWS_S3_ENDPOINT_URL=http://localhost:9000
  AWS_S3_BUCKET_NAME=cloudvault-storage
  ```
