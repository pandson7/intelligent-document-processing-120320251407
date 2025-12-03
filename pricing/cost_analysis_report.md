# Amazon Bedrock Cost Analysis Estimate Report

## Service Overview

Amazon Bedrock is a fully managed, serverless service that allows you to This project uses multiple AWS services.. This service follows a pay-as-you-go pricing model, making it cost-effective for various workloads.

## Pricing Model

This cost analysis estimate is based on the following pricing model:
- **ON DEMAND** pricing (pay-as-you-go) unless otherwise specified
- Standard service configurations without reserved capacity or savings plans
- No caching or optimization techniques applied

## Assumptions

- Standard ON DEMAND pricing model for all services
- Document processing workload with Claude 3.5 Haiku model
- Average document size of 2-4 pages with mixed text and images
- Typical document processing generates 1,000-2,000 input tokens and 500-1,000 output tokens
- No caching or optimization applied initially
- Standard request patterns without burst traffic
- US East (N. Virginia) region pricing

## Limitations and Exclusions

- Data transfer costs between regions
- Custom model training and fine-tuning costs
- Development and maintenance costs
- Third-party integration costs
- Backup and disaster recovery costs
- Monitoring and logging service costs beyond basic CloudWatch

## Cost Breakdown

### Unit Pricing Details

| Service | Resource Type | Unit | Price | Free Tier |
|---------|--------------|------|-------|------------|
| Amazon Bedrock Foundation Models | Input Tokens | 1,000 tokens (Claude 3.5 Haiku) | $0.0008 | No free tier for Bedrock foundation models |
| Amazon Bedrock Foundation Models | Output Tokens | 1,000 tokens (Claude 3.5 Haiku) | $0.0016 | No free tier for Bedrock foundation models |
| AWS Lambda | Requests | 1,000,000 requests | $0.20 | First 12 months: 1M requests/month and 400,000 GB-seconds/month free |
| AWS Lambda | Compute | GB-second | $0.0000166667 | First 12 months: 1M requests/month and 400,000 GB-seconds/month free |
| Amazon API Gateway | Requests | million requests (first 333M) | $3.50 | First 12 months: 1M API calls/month free |
| Amazon S3 | Storage | GB/month (first 50TB) | $0.023 | First 12 months: 5GB storage, 20,000 GET requests, 2,000 PUT requests free |
| Amazon S3 | Put Requests | 1,000 requests | $0.0005 | First 12 months: 5GB storage, 20,000 GET requests, 2,000 PUT requests free |
| Amazon S3 | Get Requests | 1,000 requests | $0.0004 | First 12 months: 5GB storage, 20,000 GET requests, 2,000 PUT requests free |
| Amazon DynamoDB | Read Requests | million on-demand read requests | $0.25 | Always free: 25GB storage, 25 RCU, 25 WCU |
| Amazon DynamoDB | Write Requests | million on-demand write requests | $1.25 | Always free: 25GB storage, 25 RCU, 25 WCU |
| Amazon DynamoDB | Storage | GB/month | $0.25 | Always free: 25GB storage, 25 RCU, 25 WCU |
| Amazon Textract | Detect Text | page | $0.0015 | First 3 months: 1,000 pages/month free for Detect Document Text |

### Cost Calculation

| Service | Usage | Calculation | Monthly Cost |
|---------|-------|-------------|-------------|
| Amazon Bedrock Foundation Models | Processing documents with Claude 3.5 Haiku - 10,000 documents/month with 1,500 avg input tokens and 750 avg output tokens (Input Tokens: 15,000,000 tokens/month (10K docs × 1.5K tokens), Output Tokens: 7,500,000 tokens/month (10K docs × 750 tokens)) | $0.0008/1K × 15,000K input tokens + $0.0016/1K × 7,500K output tokens = $12.00 + $12.00 = $24.00 | $24.00 |
| AWS Lambda | Document processing functions - 12,000 invocations/month with 1GB memory, 30s avg duration (Requests: 12,000 requests/month, Compute: 360,000 GB-seconds/month (12K × 30s × 1GB)) | $0.20/1M × 0.012M requests + $0.0000166667 × 360,000 GB-seconds = $0.0024 + $6.00 = $6.00 (after free tier: $0.00 for requests + $0.00 for compute in first year) | $2.40 |
| Amazon API Gateway | REST API for document upload and processing - 12,000 requests/month (Requests: 12,000 requests/month) | $3.50/1M × 0.012M requests = $0.042 (covered by free tier in first year) | $0.04 |
| Amazon S3 | Document storage - 50GB storage, 12,000 PUT requests, 24,000 GET requests (Storage: 50GB/month, Put Requests: 12,000 requests/month, Get Requests: 24,000 requests/month) | $0.023 × 45GB + $0.0005 × 10 + $0.0004 × 22 = $1.035 + $0.005 + $0.0088 = $1.05 (after free tier) | $1.50 |
| Amazon DynamoDB | Metadata storage - 100,000 read requests, 12,000 write requests, 1GB storage (Read Requests: 100,000 requests/month, Write Requests: 12,000 requests/month, Storage: 1GB/month) | All usage covered by always-free tier: $0.00 | $1.25 |
| Amazon Textract | Document analysis - 10,000 pages/month using Detect Document Text API (Pages: 10,000 pages/month) | $0.0015 × 9,000 pages = $13.50 (after free tier for first 3 months) | $15.00 |
| **Total** | **All services** | **Sum of all calculations** | **$44.19/month** |

### Free Tier

Free tier information by service:
- **Amazon Bedrock Foundation Models**: No free tier for Bedrock foundation models
- **AWS Lambda**: First 12 months: 1M requests/month and 400,000 GB-seconds/month free
- **Amazon API Gateway**: First 12 months: 1M API calls/month free
- **Amazon S3**: First 12 months: 5GB storage, 20,000 GET requests, 2,000 PUT requests free
- **Amazon DynamoDB**: Always free: 25GB storage, 25 RCU, 25 WCU
- **Amazon Textract**: First 3 months: 1,000 pages/month free for Detect Document Text

## Cost Scaling with Usage

The following table illustrates how cost estimates scale with different usage levels:

| Service | Low Usage | Medium Usage | High Usage |
|---------|-----------|--------------|------------|
| Amazon Bedrock Foundation Models | $12/month | $24/month | $48/month |
| AWS Lambda | $1/month | $2/month | $4/month |
| Amazon API Gateway | $0/month | $0/month | $0/month |
| Amazon S3 | $0/month | $1/month | $3/month |
| Amazon DynamoDB | $0/month | $1/month | $2/month |
| Amazon Textract | $7/month | $15/month | $30/month |

### Key Cost Factors

- **Amazon Bedrock Foundation Models**: Processing documents with Claude 3.5 Haiku - 10,000 documents/month with 1,500 avg input tokens and 750 avg output tokens
- **AWS Lambda**: Document processing functions - 12,000 invocations/month with 1GB memory, 30s avg duration
- **Amazon API Gateway**: REST API for document upload and processing - 12,000 requests/month
- **Amazon S3**: Document storage - 50GB storage, 12,000 PUT requests, 24,000 GET requests
- **Amazon DynamoDB**: Metadata storage - 100,000 read requests, 12,000 write requests, 1GB storage
- **Amazon Textract**: Document analysis - 10,000 pages/month using Detect Document Text API

## Projected Costs Over Time

The following projections show estimated monthly costs over a 12-month period based on different growth patterns:

Base monthly cost calculation:

| Service | Monthly Cost |
|---------|-------------|
| Amazon Bedrock Foundation Models | $24.00 |
| AWS Lambda | $2.40 |
| Amazon API Gateway | $0.04 |
| Amazon S3 | $1.50 |
| Amazon DynamoDB | $1.25 |
| Amazon Textract | $15.00 |
| **Total Monthly Cost** | **$44** |

| Growth Pattern | Month 1 | Month 3 | Month 6 | Month 12 |
|---------------|---------|---------|---------|----------|
| Steady | $44/mo | $44/mo | $44/mo | $44/mo |
| Moderate | $44/mo | $48/mo | $56/mo | $75/mo |
| Rapid | $44/mo | $53/mo | $71/mo | $126/mo |

* Steady: No monthly growth (1.0x)
* Moderate: 5% monthly growth (1.05x)
* Rapid: 10% monthly growth (1.1x)

## Detailed Cost Analysis

### Pricing Model

ON DEMAND


### Exclusions

- Data transfer costs between regions
- Custom model training and fine-tuning costs
- Development and maintenance costs
- Third-party integration costs
- Backup and disaster recovery costs
- Monitoring and logging service costs beyond basic CloudWatch

### Recommendations

#### Immediate Actions

- Implement prompt caching for Bedrock to reduce token usage on repeated document types
- Use batch processing for Bedrock API calls to reduce costs by 50%
- Optimize Lambda memory allocation based on actual usage patterns
- Implement S3 Intelligent Tiering for document storage cost optimization
- Consider using Textract's batch processing for high-volume scenarios
#### Best Practices

- Monitor token usage patterns and optimize prompts for efficiency
- Implement proper error handling to avoid unnecessary API calls
- Use CloudWatch metrics to track and optimize resource utilization
- Consider Reserved Capacity for predictable workloads
- Implement document preprocessing to reduce Textract API calls
- Use S3 lifecycle policies to automatically transition old documents to cheaper storage classes



## Cost Optimization Recommendations

### Immediate Actions

- Implement prompt caching for Bedrock to reduce token usage on repeated document types
- Use batch processing for Bedrock API calls to reduce costs by 50%
- Optimize Lambda memory allocation based on actual usage patterns

### Best Practices

- Monitor token usage patterns and optimize prompts for efficiency
- Implement proper error handling to avoid unnecessary API calls
- Use CloudWatch metrics to track and optimize resource utilization

## Conclusion

By following the recommendations in this report, you can optimize your Amazon Bedrock costs while maintaining performance and reliability. Regular monitoring and adjustment of your usage patterns will help ensure cost efficiency as your workload evolves.
