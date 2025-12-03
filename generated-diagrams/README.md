# Intelligent Document Processing - AWS Architecture Diagrams

This directory contains comprehensive AWS architecture diagrams for the Intelligent Document Processing application.

## Generated Diagrams

### 1. Main Architecture Overview
**File:** `idp_main_architecture.png`
**Description:** Complete system architecture showing all AWS services, data flow, and component relationships. Includes React frontend, API Gateway, Lambda functions, S3 storage, DynamoDB, and AI services (Textract and Bedrock).

### 2. Document Processing Pipeline
**File:** `idp_data_flow.png`
**Description:** Detailed data flow diagram showing the 5-phase document processing pipeline:
- Phase 1: Document Upload
- Phase 2: OCR Extraction with Textract
- Phase 3: Document Classification with Bedrock
- Phase 4: Content Summarization with Bedrock
- Phase 5: Results Retrieval

### 3. API Architecture & Endpoints
**File:** `idp_api_architecture.png`
**Description:** Focused view of the API layer showing REST endpoints, Lambda function routing, and backend service connections. Includes security and monitoring components.

### 4. Security & Monitoring Architecture
**File:** `idp_security_monitoring.png`
**Description:** Security-focused diagram showing IAM roles, permissions, encryption, and comprehensive monitoring setup with CloudWatch.

## Architecture Highlights

### Core AWS Services Used
- **API Gateway**: REST API endpoints for frontend communication
- **Lambda Functions**: Serverless processing (Node.js 18.x runtime)
- **S3**: Document storage with private access
- **DynamoDB**: Results storage with encryption at rest
- **Amazon Textract**: OCR and document analysis
- **Amazon Bedrock (Claude 4)**: AI-powered classification and summarization

### Key Design Principles
- **Serverless Architecture**: No server management required
- **Event-Driven Processing**: S3 events trigger processing pipeline
- **Secure by Default**: Private S3 access, IAM roles, encryption
- **Comprehensive Monitoring**: CloudWatch logs, metrics, and alarms
- **Scalable Design**: Auto-scaling Lambda functions and DynamoDB

### Security Features
- IAM roles with minimal required permissions
- S3 bucket with private access only
- DynamoDB encryption at rest
- Input validation for file types and sizes
- Error handling to prevent information disclosure

### Monitoring & Observability
- CloudWatch Logs for all Lambda functions
- CloudWatch Metrics for API Gateway performance
- CloudWatch Alarms for error monitoring
- Custom metrics for processing success rates

## File Format Support
- **PDF Documents**: Processed via Textract Document Analysis API
- **Image Files (JPEG/PNG)**: Processed via Textract Image Analysis API
- **Size Limits**: Maximum 10MB per document

## Document Categories
The system classifies documents into the following categories:
- Dietary Supplement
- Stationery
- Kitchen Supplies
- Medicine
- Driver License
- Invoice
- W2
- Other

## Generated: December 3, 2025
