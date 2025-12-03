# Technical Design Document

## Architecture Overview

The Intelligent Document Processing application follows a serverless architecture using AWS services. The system consists of a React frontend hosted locally, API Gateway for REST endpoints, Lambda functions for processing logic, S3 for document storage, DynamoDB for results storage, and AWS AI services (Textract and Bedrock) for document processing.

## System Components

### Frontend Layer
- **Technology**: React.js application
- **Hosting**: Local development server
- **Responsibilities**: 
  - File upload interface
  - Results display
  - Processing status tracking
  - Error handling and user feedback

### API Layer
- **Service**: Amazon API Gateway (REST API)
- **Authentication**: None (prototype application)
- **Endpoints**:
  - POST /upload - Document upload
  - GET /status/{documentId} - Processing status
  - GET /results/{documentId} - Processing results

### Processing Layer
- **Service**: AWS Lambda Functions
- **Runtime**: Node.js 18.x
- **Functions**:
  - Upload Handler: Processes file uploads and stores in S3
  - OCR Processor: Handles Textract integration and JSON extraction
  - Classifier: Manages document classification using Bedrock
  - Summarizer: Generates document summaries using Bedrock
  - Results Handler: Retrieves and formats results from DynamoDB

### Storage Layer
- **Document Storage**: Amazon S3
  - Bucket structure: `idp-documents-{environment}/`
  - File organization: `{documentId}/{originalFileName}`
- **Results Storage**: Amazon DynamoDB
  - Table: `idp-processing-results`
  - Partition Key: `documentId` (String)
  - Attributes: `status`, `extractedData`, `classification`, `summary`, `createdAt`, `updatedAt`, `errorDetails`

### AI Services Layer
- **OCR Service**: Amazon Textract
  - Document Analysis API for key-value extraction
  - Supports PDF, JPEG, PNG formats
- **LLM Service**: Amazon Bedrock with Claude 4
  - Document classification
  - Content summarization
  - JSON parsing and validation

## Data Flow Architecture

### Document Processing Pipeline

1. **Upload Phase**
   - User uploads document via React frontend
   - API Gateway receives POST request
   - Upload Lambda validates file format
   - Document stored in S3 with unique ID
   - DynamoDB record created with "processing" status

2. **OCR Extraction Phase**
   - S3 event triggers OCR Lambda
   - Textract processes document based on format:
     - PDF: Document analysis
     - JPEG/PNG: Image analysis
   - Extracted text sent to Bedrock Claude for JSON structuring
   - Results stored in DynamoDB

3. **Classification Phase**
   - OCR completion triggers Classification Lambda
   - Bedrock Claude analyzes content for category assignment
   - Categories: Dietary Supplement, Stationery, Kitchen Supplies, Medicine, Driver License, Invoice, W2, Other
   - Classification result stored in DynamoDB

4. **Summarization Phase**
   - Classification completion triggers Summarization Lambda
   - Bedrock Claude generates concise summary
   - Summary stored in DynamoDB
   - Document status updated to "completed"

5. **Results Retrieval**
   - Frontend polls status endpoint
   - When complete, retrieves full results
   - Displays extracted data, classification, and summary

## File Format Handling Strategy

### PDF Documents
- **Textract**: Use Document Analysis API
- **Bedrock**: Pass as `document` type with base64 encoding
- **Size Limits**: Maximum 10MB for Textract

### Image Files (JPEG/PNG)
- **Textract**: Use Document Analysis API
- **Bedrock**: Pass as `image` type with base64 encoding
- **Size Limits**: Maximum 10MB for Textract

## Database Schema

### DynamoDB Table: idp-processing-results

```json
{
  "documentId": "string (partition key)",
  "status": "string (processing|completed|failed)",
  "originalFileName": "string",
  "fileFormat": "string (pdf|jpeg|png)",
  "extractedData": "object (JSON key-value pairs)",
  "classification": "string (category name)",
  "summary": "string",
  "createdAt": "string (ISO timestamp)",
  "updatedAt": "string (ISO timestamp)",
  "errorDetails": "string (optional)"
}
```

## API Specifications

### POST /upload
**Request**: Multipart form data with file
**Response**: 
```json
{
  "documentId": "string",
  "status": "processing",
  "message": "Document uploaded successfully"
}
```

### GET /status/{documentId}
**Response**:
```json
{
  "documentId": "string",
  "status": "processing|completed|failed",
  "currentStep": "ocr|classification|summarization|completed"
}
```

### GET /results/{documentId}
**Response**:
```json
{
  "documentId": "string",
  "status": "completed",
  "extractedData": {},
  "classification": "string",
  "summary": "string",
  "createdAt": "string"
}
```

## Security Considerations

- S3 bucket configured with private access
- Lambda functions use IAM roles with minimal permissions
- API Gateway configured without authentication (prototype only)
- Input validation for file types and sizes
- Error handling to prevent information disclosure

## Performance Considerations

- Lambda functions configured with appropriate memory allocation
- DynamoDB configured with on-demand billing
- S3 lifecycle policies for document cleanup
- Async processing to handle multiple documents
- Frontend polling with exponential backoff

## Error Handling Strategy

- Comprehensive error logging in CloudWatch
- Graceful degradation for partial processing failures
- User-friendly error messages in frontend
- Retry logic for transient failures
- Dead letter queues for failed processing

## Deployment Architecture

- CDK for Infrastructure as Code
- Single stack deployment
- Environment-specific configurations
- Local frontend development server
- No CI/CD pipeline (simple deployment model)

## Monitoring and Logging

- CloudWatch Logs for all Lambda functions
- CloudWatch Metrics for API Gateway
- DynamoDB metrics monitoring
- Custom metrics for processing success rates
- Error alerting for critical failures
