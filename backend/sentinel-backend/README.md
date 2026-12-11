# Sentinel CSPM — Enterprise Cloud Security Posture Management Platform

> **Production-Ready Cloud Security Posture Management (CSPM) & Compliance Governance Platform**  
> **Tech Stack:** Java 21 LTS · Spring Boot 3.4.1 · React 18 · TypeScript · PostgreSQL 17 · AWS SDK v2 · Vite · Recharts · ReactFlow · Docker Compose

---

## 1. Executive Summary & Problem Statement

Modern cloud organizations operating on **Amazon Web Services (AWS)** face continuous vulnerabilities arising from configuration drift, over-permissive network access, publicly accessible object storage, unmonitored infrastructure, and fragmented compliance visibility. Over 80% of cloud security incidents originate from preventable customer misconfigurations rather than provider-side vulnerabilities:

- **Unrestricted Administrative Ingress:** Security groups exposing administrative ports (SSH 22, RDP 3389) directly to `0.0.0.0/0` or `::/0`.
- **Public Cloud Storage Exposure:** S3 buckets configured without comprehensive S3 Block Public Access (BPA) or with permissive access policies and public ACLs.
- **Identity & Privilege Gaps:** Cloud administrators and IAM users operating without Multi-Factor Authentication (MFA).
- **Silent Auditing Failure:** AWS CloudTrail logging stopped, missing multi-region event logging, or single-point-of-failure trails.
- **Unencrypted Persistent Storage:** Amazon EBS storage volumes provisioned without default cryptographic encryption at rest.

**Sentinel CSPM** is a production-grade, locally deployable and container-ready Cloud Security Posture Management engine. It connects to AWS accounts via **AWS STS AssumeRole** using unique cryptographic **External IDs**, conducts paginated automated discovery across AWS services, deterministically evaluates 9 CIS-aligned security rules with raw JSON evidence, supports **least-privilege allowlisted remediation with permission preview and explicit authorization**, and verifies fixes in real time.

---

## 2. High-Level Architecture

```mermaid
graph TD
    subgraph Client ["Frontend Console (React 18 + TypeScript + Vite + Nginx)"]
        UI["Sentinel Single Page App (Port 80 / 5173)"]
        Dash["Posture Dashboard & Risk Center"]
        Conn["AWS Connection Wizard (STS AssumeRole)"]
        ScanUI["Scan Execution & Real-Time History"]
        FindUI["Findings & Raw AWS Evidence"]
        RemedUI["Allowlisted Remediation & Permission Preview"]
        GraphUI["Interactive Topology Graph"]
        PolicyUI["Policies & CIS/NIST Compliance"]
        TrendUI["Historical Posture & Trends"]
        LegalUI["Privacy, Terms & Support Portal"]
    end

    subgraph Backend ["Backend Engine (Java 21 + Spring Boot 3.4.1)"]
        AuthFilter["JwtAuthenticationFilter & Strict RBAC"]
        AccMgr["CloudAccountService (STS Verification)"]
        ScanEngine["AwsFullScanService (AWS SDK v2 Paginators)"]
        EvalEngine["Deterministic Rule Evaluators (9 Rules)"]
        RemedEngine["RemediationService (Allowlisted Fixes)"]
        AuditService["AuditLogService (Immutable Audit Logs)"]
        RiskEngine["RiskCenterController (Aggregated Scoring)"]
        TrendEngine["TrendController (Historical Trajectory)"]
        PolicyEngine["PolicyController (CIS / NIST Frameworks)"]
        HealthCtrl["HealthController (Active JDBC & Memory Probes)"]
    end

    subgraph Storage ["Database Layer (PostgreSQL 17 / Versioned Migrations)"]
        DB[("PostgreSQL 17 (cspm_db)")]
        Mig1["V1__init_schema.sql (9 Relational Tables)"]
        Mig2["V2__seed_baseline_security_rules.sql"]
    end

    subgraph AWS_Cloud ["Target Amazon Web Services Account"]
        STS["AWS STS (AssumeRole + External ID)"]
        ScannerRole["SentinelReadOnlyScannerRole (Read-Only Least Privilege)"]
        RemedRole["SentinelRemediationRole (Explicit Allowlisted Actions)"]
        S3["Amazon S3 Buckets & BPA"]
        EC2["Amazon EC2 Instances & Security Groups"]
        IAM["AWS IAM Users & MFA Devices"]
        CT["AWS CloudTrail Metadata"]
        EBS["Amazon EBS Volumes"]
    end

    UI -->|HTTPS / REST API + JWT Bearer| AuthFilter
    AuthFilter --> AccMgr
    AuthFilter --> ScanEngine
    AuthFilter --> RemedEngine
    AuthFilter --> RiskEngine
    AuthFilter --> TrendEngine
    AuthFilter --> PolicyEngine
    AuthFilter --> HealthCtrl

    AccMgr -->|AssumeRole + Unique External ID| STS
    STS -->|Temporary Scoped Credentials| ScannerRole
    ScanEngine -->|Paginated Read APIs| ScannerRole
    ScannerRole --> S3
    ScannerRole --> EC2
    ScannerRole --> IAM
    ScannerRole --> CT
    ScannerRole --> EBS

    RemedEngine -->|Authorized Remediation| RemedRole
    RemedRole -->|PutPublicAccessBlock / RevokeIngress / StartLogging| S3

    ScanEngine --> EvalEngine
    EvalEngine --> DB
    RemedEngine --> AuditService
    AuditService --> DB
    HealthCtrl -->|Connection.isValid(2)| DB
    Mig1 --> DB
    Mig2 --> DB
```

---

## 3. Supported Security Rules & Framework Alignments

Sentinel CSPM deterministically evaluates 9 foundational security rules. Every scan preserves exact AWS API responses, structures raw evidence in Jackson JSON, and classifies findings into `CRITICAL`, `HIGH`, `MEDIUM`, or `LOW`:

| Rule ID | Rule Name | Target Resource | Severity | Detection Logic | Automated Remediation | Aligned Frameworks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`CSPM-IAM-001`** | IAM User Missing MFA | `AWS::IAM::User` | **HIGH** | Inspects virtual and hardware MFA devices via `listMFADevices`. Flags users with 0 devices. | Manual Guidance (Requires user hardware token/app) | CIS AWS 1.5, SOC 2 CC6.1, ISO 27001 A.9.4 |
| **`CSPM-S3-001`** | S3 Bucket Confirmed Publicly Accessible | `AWS::S3::Bucket` | **CRITICAL** | Queries bucket policy status (`GetBucketPolicyStatus`) and public ACL grants (`GetBucketAcl`). | `ENABLE_S3_BLOCK_PUBLIC_ACCESS` | CIS AWS 2.1.5, PCI DSS 1.3, HIPAA §164.312 |
| **`CSPM-S3-002`** | S3 Incomplete Block Public Access | `AWS::S3::Bucket` | **MEDIUM** | Checks if any of the 4 BPA flags (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`) are unset. | `ENABLE_S3_BLOCK_PUBLIC_ACCESS` | CIS AWS 2.1.5, SOC 2 CC6.6 |
| **`CSPM-S3-003`** | S3 Missing Server-Side Encryption | `AWS::S3::Bucket` | **HIGH** | Inspects bucket encryption status (`GetBucketEncryption`). Flags buckets without default SSE-S3 or SSE-KMS. | Manual Guidance (Bucket Key / KMS Selection) | CIS AWS 2.1.1, NIST 800-53 SC-13, ISO 27001 A.10.1 |
| **`CSPM-EC2-001`** | Security Group Allows Public SSH (Port 22) | `AWS::EC2::SecurityGroup` | **CRITICAL** | Evaluates inbound IPv4/IPv6 CIDRs. Flags ingress rules opening TCP 22 to `0.0.0.0/0` or `::/0`. | `REVOKE_SECURITY_GROUP_INGRESS` | CIS AWS 5.2, PCI DSS 1.2, NIST 800-53 AC-17 |
| **`CSPM-EC2-002`** | Security Group Allows Public RDP (Port 3389) | `AWS::EC2::SecurityGroup` | **CRITICAL** | Evaluates inbound IPv4/IPv6 CIDRs. Flags ingress rules opening TCP 3389 to `0.0.0.0/0` or `::/0`. | `REVOKE_SECURITY_GROUP_INGRESS` | CIS AWS 5.3, PCI DSS 1.2, NIST 800-53 AC-17 |
| **`CSPM-CT-001`** | CloudTrail Logging Stopped or Not Multi-Region | `AWS::CloudTrail::Trail` | **HIGH** | Queries trail status (`GetTrailStatus`). Flags trails where `IsLogging == false` or `IsMultiRegionTrail == false`. | `START_CLOUDTRAIL_LOGGING` | CIS AWS 3.1, SOC 2 CC7.2, ISO 27001 A.12.4 |
| **`CSPM-CT-002`** | AWS Account Missing Active CloudTrail | `AWS::CloudTrail::Trail` | **CRITICAL** | Identifies accounts with 0 configured trails or without an active multi-region management trail. | Manual Guidance (CloudTrail Provisioning) | CIS AWS 3.1, NIST 800-53 AU-2 |
| **`CSPM-BAK-001`** | EBS Volume Unencrypted / Missing Backup Plan | `AWS::EC2::Volume` | **MEDIUM** | Checks volume encryption status (`encrypted == false`) and AWS Backup tagging metadata. | Manual Guidance (Snapshot Lifecycle Plan) | CIS AWS 2.2.1, ISO 27001 A.12.3 |

---

## 4. Security & Cloud Access Model

### 1. Zero Usable Hardcoded Secrets
- Default admin passwords and fallback JWT secret strings have been completely removed from application code.
- `JwtService` enforces that `APP_JWT_SECRET` must be set via environment variable with a minimum length of 32 characters (256-bit entropy). If missing or weak, the backend fails to boot immediately.
- The initial bootstrap administrator is only created if `SENTINEL_BOOTSTRAP_ADMIN_PASSWORD` (min 10 characters) is explicitly provided. If omitted and no users exist in PostgreSQL, the server logs a critical warning rather than provisioning insecure defaults.

### 2. Tenant Isolation & IDOR Protection
- Every account-scoped endpoint (`/api/accounts`, `/api/scans`, `/api/findings`, `/api/remediation`, `/api/risk`, `/api/trends`, `/api/reports`, `/api/exceptions`, `/api/settings`) resolves the calling user identity strictly from the authenticated JWT security context.
- SQL queries and JPA repository lookups join on `cloud_account.user_id = current_user.id`. A non-admin user cannot access another tenant's AWS account ID, findings, scan logs, or topology nodes even if guessing database IDs.

### 3. Least-Privilege AWS IAM Roles
Sentinel CSPM separates scanning privileges from remediation privileges across two distinct IAM roles:

#### A. Read-Only Scanner Role (`SentinelReadOnlyScannerRole`)
Attach this trust policy to allow Sentinel's AWS identity to assume the role only when presenting the account's unique `ExternalId`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::<SENTINEL_AWS_ACCOUNT_ID>:root"
      },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": {
          "sts:ExternalId": "<UNIQUE_EXTERNAL_ID_FROM_SENTINEL_UI>"
        }
      }
    }
  ]
}
```

Attach this narrowly scoped **Read-Only Permissions Policy**:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SentinelReadOnlyScanPermissions",
      "Effect": "Allow",
      "Action": [
        "ec2:DescribeInstances",
        "ec2:DescribeSecurityGroups",
        "ec2:DescribeVolumes",
        "ec2:DescribeRegions",
        "s3:ListAllMyBuckets",
        "s3:GetBucketLocation",
        "s3:GetBucketPublicAccessBlock",
        "s3:GetBucketPolicyStatus",
        "s3:GetBucketAcl",
        "s3:GetEncryptionConfiguration",
        "iam:ListUsers",
        "iam:ListMFADevices",
        "cloudtrail:DescribeTrails",
        "cloudtrail:GetTrailStatus"
      ],
      "Resource": "*"
    }
  ]
}
```

#### B. Remediation Role (`SentinelRemediationRole` - Optional)
Only grant write permissions for allowlisted remediation actions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SentinelAllowlistedRemediation",
      "Effect": "Allow",
      "Action": [
        "s3:PutPublicAccessBlock",
        "s3:GetPublicAccessBlock",
        "ec2:RevokeSecurityGroupIngress",
        "cloudtrail:StartLogging",
        "cloudtrail:GetTrailStatus"
      ],
      "Resource": "*"
    }
  ]
}
```

### 4. Explicit Remediation Authorization & Audit Trail
Remediation actions cannot be triggered accidentally or silently:
1. **Permission Preview:** The operator must click "Preview Fix" to review what API call will run, target AWS ARN, required IAM actions, and rollback/blast radius risks.
2. **Explicit Confirmation:** The operator must check the legal confirmation checkbox before the execute button becomes active.
3. **Execution & Verification:** The backend executes the API modification and immediately re-evaluates the target resource.
4. **Immutable Audit Log:** Every action records the user ID, timestamp, target AWS Account ID, resource ARN, action name, and verification status in `audit_logs`.

---

## 5. Database Migrations & Production Schema

Sentinel CSPM utilizes versioned database migrations (`src/main/resources/db/migration/`) and enforces Hibernate validation mode (`spring.jpa.hibernate.ddl-auto=validate`) in production.

### Migration Files
1. **`V1__init_schema.sql`**: Creates all 9 production relational tables with primary keys, foreign key constraints, check constraints, and performance indexes:
   - `users`: User identity, hashed credentials, and roles.
   - `cloud_accounts`: AWS connection parameters, role ARNs, and unique external IDs.
   - `cloud_resources`: Discovered AWS resources with JSON metadata.
   - `security_rules`: Posture evaluation rule definitions and severity levels.
   - `findings`: Real-time compliance violations with raw JSON evidence.
   - `scan_history`: Immutable records of scan executions and durations.
   - `audit_logs`: Governance logs for account creations, scans, and remediations.
   - `exception_requests`: Compliance risk exemptions with approval status.
   - `user_settings`: User dashboard preferences, alert frequencies, and thresholds.
2. **`V2__seed_baseline_security_rules.sql`**: Seeds the 9 baseline posture detection rules with standard CIS descriptions and remediation mappings.
3. **`V3__organizations_and_rbac.sql` – `V6__add_aws_profile_and_identity_columns.sql`**: Adds multi-tenant organizations, expanded security rules, `user_settings`, and non-destructive `cloud_accounts` columns (`aws_profile`, `caller_arn`, `caller_identity`).

---

## 6. Environment Variables & Windows AWS CLI Profile Setup

### Configuring Named AWS CLI Profiles (Windows PowerShell)

Sentinel CSPM uses **AWS SDK for Java v2** and reads credentials directly from your local AWS CLI shared credentials/config files (`%USERPROFILE%\.aws\credentials` and `%USERPROFILE%\.aws\config`) or the standard AWS default credential provider chain. **Never copy access keys or secret keys into Java code, `application.properties`, `.env`, or frontend forms.**

Run these commands in **Windows PowerShell**:

```powershell
# 1. Configure your named AWS CLI profile (prompts securely for Access Key, Secret Key, Region, Output)
aws configure --profile cspm-new
# AWS Access Key ID: <your IAM access key>
# AWS Secret Access Key: <your IAM secret key>
# Default region name: us-east-1
# Default output format: json

# 2. Verify STS authentication works before starting Sentinel
aws sts get-caller-identity --profile cspm-new

# 3. Export environment variables for the Spring Boot backend session
$env:AWS_PROFILE = "cspm-new"
$env:AWS_REGION = "us-east-1"
```

In `application.properties`, local development defaults to:
- `app.aws.profile=${AWS_PROFILE:cspm-new}`
- `app.aws.region=${AWS_REGION:us-east-1}`

Override `AWS_PROFILE` and `AWS_REGION` via environment variables in staging or production deployments.

### Backend (`sentinel-backend/.env`)

| Variable | Required in Prod | Default Value | Description |
| :--- | :--- | :--- | :--- |
| `SPRING_DATASOURCE_URL` | **Yes** | `jdbc:postgresql://db:5432/cspm_db` | JDBC URL for PostgreSQL database. |
| `SPRING_DATASOURCE_USERNAME` | **Yes** | `postgres` | Database username. |
| `SPRING_DATASOURCE_PASSWORD` | **Yes** | *None (Must set)* | Database password. |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | No | `validate` | Production DDL mode. Set to `validate` to prevent accidental schema drift. |
| `APP_JWT_SECRET` | **Yes** | *None (Must set)* | HMAC-SHA256 secret key. **Must be >= 32 characters** (256-bit). |
| `APP_JWT_EXPIRATION_MS` | No | `86400000` | JWT expiration duration in milliseconds (default 24h). |
| `SENTINEL_BOOTSTRAP_ADMIN_EMAIL`| No | `admin@company.com` | Email address for initial administrator account. |
| `SENTINEL_BOOTSTRAP_ADMIN_PASSWORD` | **Yes (1st boot)** | *None* | Initial password (min 10 chars). Leave unset after initial setup. |
| `SENTINEL_BOOTSTRAP_ADMIN_NAME` | No | `System Administrator`| Full name of initial administrator. |
| `CORS_ALLOWED_ORIGINS` | No | `http://localhost:5173,http://localhost:3000,http://localhost:80` | Comma-separated list of allowed frontend origins. |
| `AWS_PROFILE` | No | `cspm-new` (local default) | Named AWS CLI profile loaded from local `~/.aws/credentials` & `~/.aws/config`. Leave blank in EC2/ECS to use IAM role chain. |
| `AWS_REGION` | No | `us-east-1` | Default AWS Region for STS verification and resource scanning. |
| `SERVER_PORT` | No | `8080` | Port for Spring Boot HTTP server. |

### Frontend (`sentinel-frontend/.env`)

| Variable | Required in Prod | Default Value | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No | *Empty string (relative `/api`)* | Base URL for backend API. In Docker/Nginx, leave empty so Nginx reverse-proxies `/api` to the backend. In standalone development, set to `http://localhost:8080`. |

---

## 7. Production Deployment (Docker Compose)

The easiest and most reliable method to deploy Sentinel CSPM in production is using the root `docker-compose.yml`:

```
cloud_college_project/
├── docker-compose.yml
├── sentinel-backend/
│   ├── Dockerfile
│   └── src/main/resources/db/migration/
└── sentinel-frontend/
    ├── Dockerfile
    └── nginx.conf
```

### Quickstart Deployment Commands

1. **Configure Environment:**
   Create a root `.env` file or export your production credentials:
   ```bash
   cp sentinel-backend/.env.example .env
   # Edit .env and supply strong secrets:
   # POSTGRES_PASSWORD=YourStrongDatabasePassword123!
   # APP_JWT_SECRET=Your64CharacterCryptographicallySecureProductionSecretKey2026!
   # SENTINEL_BOOTSTRAP_ADMIN_PASSWORD=YourInitialAdminPassword123!
   ```

2. **Build and Launch Containers:**
   ```bash
   docker compose up -d --build
   ```

3. **Verify Container Health:**
   ```bash
   docker compose ps
   ```
   All three services (`sentinel-postgres`, `sentinel-backend`, `sentinel-frontend`) should display `Up (healthy)`.

4. **Access the Console:**
   Open `http://localhost` (or your server domain/IP on port 80).
   Log in with:
   - **Email:** `admin@company.com` (or your configured email)
   - **Password:** The password configured in `SENTINEL_BOOTSTRAP_ADMIN_PASSWORD`.

---

## 8. Database Backup & Disaster Recovery

### Creating a Database Backup
To take a complete snapshot of PostgreSQL database schema and data:

```bash
# In Docker environment:
docker exec -t sentinel-postgres pg_dump -U postgres -d cspm_db -F c -b -v -f /tmp/cspm_db_backup.dump
docker cp sentinel-postgres:/tmp/cspm_db_backup.dump ./backups/cspm_db_$(date +%Y%m%d_%H%M%S).dump

# On a bare-metal / standalone PostgreSQL instance:
pg_dump -h localhost -p 5432 -U postgres -d cspm_db -F c -b -v -f cspm_db_backup.dump
```

### Restoring from a Backup
To restore the database on a fresh host or recover from corruption:

```bash
# 1. Terminate active backend connections
docker stop sentinel-backend

# 2. Re-create database and restore snapshot
docker exec -i sentinel-postgres psql -U postgres -c "DROP DATABASE IF EXISTS cspm_db;"
docker exec -i sentinel-postgres psql -U postgres -c "CREATE DATABASE cspm_db;"
docker cp ./backups/cspm_db_backup.dump sentinel-postgres:/tmp/cspm_db_backup.dump
docker exec -i sentinel-postgres pg_restore -U postgres -d cspm_db -v /tmp/cspm_db_backup.dump

# 3. Restart backend service
docker start sentinel-backend
```

---

## 9. Local Development Setup (Without Docker)

### Prerequisites
- **Java Development Kit (JDK):** Version 21 LTS installed (`java -version`).
- **Node.js:** Version 18+ or 22+ LTS installed (`node -v`).
- **PostgreSQL 16 or 17:** Running locally on port 5432.

### Step 1: Initialize Database
```bash
psql -U postgres -c "CREATE DATABASE cspm_db;"
psql -U postgres -d cspm_db -f sentinel-backend/src/main/resources/db/migration/V1__init_schema.sql
psql -U postgres -d cspm_db -f sentinel-backend/src/main/resources/db/migration/V2__seed_baseline_security_rules.sql
```

### Step 2: Start Backend
```bash
cd sentinel-backend
# Set required environment variables:
export APP_JWT_SECRET="LocalDevelopmentSecretKeyWithAtLeast32CharactersRequired2026!"
export SENTINEL_BOOTSTRAP_ADMIN_PASSWORD="AdminLocalPassword2026!"
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:5432/cspm_db"
export SPRING_DATASOURCE_USERNAME="postgres"
export SPRING_DATASOURCE_PASSWORD="postgres"

./mvnw spring-boot:run
```
*(On Windows PowerShell, use `$env:APP_JWT_SECRET = "..."` and `.\mvnw.cmd spring-boot:run`)*

### Step 3: Start Frontend
```bash
cd sentinel-frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 10. Automated Testing & Quality Verification

All automated tests in Sentinel CSPM run **without requiring live AWS credentials**. Test suites use mock SDK models and in-memory test databases:

### 1. Run Backend Unit & Integration Tests
```bash
cd sentinel-backend
./mvnw test
```
*(Or in `cspm-backend`)*

**Test Suite Coverage (22 Tests Total):**
- **`EvaluatorRulesTest` (13 tests):** Validates all 9 security rule evaluators with mock AWS SDK responses (testing pass, fail, public S3 policy, incomplete BPA, disabled CloudTrail, public SG ingress, and permission-denied cases).
- **`NewEndpointsTest` (5 integration tests):** Tests the newly added `/api/health` active probe, `/api/trends` trajectory aggregation, `/api/risk` risk engine calculations, `/api/policies` CIS/NIST compliance mappings, and `/api/settings` database persistence.
- **`CspmBackenedApplicationTests` (4 integration tests):** Spring Boot test context verification, tenant isolation enforcement (User A cannot access User B's accounts or resources), and allowlisted remediation preview generation.

### 2. Run Frontend Typecheck & Production Build
```bash
cd sentinel-frontend
npm run typecheck
npm run build
```
*(Or in `cspm-frontend`)*

- **`npm run typecheck`:** Runs `tsc -p tsconfig.app.json --noEmit` across all pages, components, and API service clients with 0 errors.
- **`npm run build`:** Emits optimized production bundles to `dist/` with code-splitting, CSS minification, and gzip validation in under 15 seconds.

---

## 11. Website Completeness & Legal Placeholders

Sentinel CSPM includes full production support and compliance pages. The following placeholders are marked with `[PLACEHOLDER]` tags in the codebase for legal/operational customization:

| Document / Page | File Path | Editable Placeholders |
| :--- | :--- | :--- |
| **Privacy Policy** | `src/pages/legal/PrivacyPage.tsx` | `[ORGANIZATION_NAME]`, `[PRIVACY_OFFICER_EMAIL]`, `[MAILING_ADDRESS]`, `[DATA_PROTECTION_AUTHORITY]` |
| **Terms of Service** | `src/pages/legal/TermsPage.tsx` | `[ORGANIZATION_NAME]`, `[GOVERNING_JURISDICTION]`, `[DISPUTE_VENUE]`, `[LEGAL_CONTACT_EMAIL]` |
| **Support & SLA Portal** | `src/pages/legal/SupportPage.tsx` | `[SUPPORT_EMAIL]`, `[SECURITY_DISCLOSURE_EMAIL]`, `[TELEPHONE_NUMBER]`, `[SLO_HOURS]` |

---

## 12. Scope & Operational Limitations

1. **Cloud Provider:** Amazon Web Services (AWS). Azure and Google Cloud Platform (GCP) schema hooks exist but evaluator engines are scheduled for v2.0.
2. **Resource Coverage:** IAM Users, S3 Buckets, EC2 Instances, EC2 Security Groups, EBS Volumes, and CloudTrail Trails.
3. **Application Security Layer:** Layer 7 resources (e.g. AWS WAF, API Gateway, AppSync) are honestly reported as "Roadmap / Out of Scope" in the UI rather than presenting fabricated or simulated data.
4. **Remediation Execution:** Automated remediation is restricted to allowlisted operations (`ENABLE_S3_BLOCK_PUBLIC_ACCESS`, `REVOKE_SECURITY_GROUP_INGRESS`, `START_CLOUDTRAIL_LOGGING`). IAM modifications and volume re-encryption require manual guidance.
