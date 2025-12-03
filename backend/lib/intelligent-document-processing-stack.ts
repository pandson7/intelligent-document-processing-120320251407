import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import { Construct } from 'constructs';

export class IntelligentDocumentProcessingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const suffix = '120320251407';

    // S3 Bucket for document storage
    const documentBucket = new s3.Bucket(this, `DocumentBucket${suffix}`, {
      bucketName: `idp-documents-${suffix}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      cors: [{
        allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.POST, s3.HttpMethods.PUT],
        allowedOrigins: ['*'],
        allowedHeaders: ['*'],
      }],
    });

    // DynamoDB table for processing results
    const resultsTable = new dynamodb.Table(this, `ResultsTable${suffix}`, {
      tableName: `idp-processing-results-${suffix}`,
      partitionKey: { name: 'documentId', type: dynamodb.AttributeType.STRING },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      billingMode: dynamodb.BillingMode.PROVISIONED,
      readCapacity: 5,
      writeCapacity: 5,
    });

    // Enable auto scaling
    resultsTable.autoScaleReadCapacity({
      minCapacity: 1,
      maxCapacity: 10,
    });
    resultsTable.autoScaleWriteCapacity({
      minCapacity: 1,
      maxCapacity: 10,
    });

    // IAM role for Lambda functions
    const lambdaRole = new iam.Role(this, `LambdaRole${suffix}`, {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
      inlinePolicies: {
        BedrockPolicy: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['bedrock:InvokeModel'],
              resources: [
                `arn:aws:bedrock:us-east-1:${this.account}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0`,
                `arn:aws:bedrock:*::foundation-model/anthropic.claude-sonnet-4-20250514-v1:0`
              ],
            }),
          ],
        }),
        TextractPolicy: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['textract:AnalyzeDocument'],
              resources: ['*'],
            }),
          ],
        }),
        LambdaInvokePolicy: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ['lambda:InvokeFunction'],
              resources: ['*'],
            }),
          ],
        }),
      },
    });

    // Grant permissions to Lambda role
    documentBucket.grantReadWrite(lambdaRole);
    resultsTable.grantReadWriteData(lambdaRole);

    // Lambda functions
    const uploadHandler = new lambda.Function(this, `UploadHandler${suffix}`, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { DynamoDBClient, PutItemCommand } = require('@aws-sdk/client-dynamodb');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3 = new S3Client({});
const dynamodb = new DynamoDBClient({});

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers };
  }

  try {
    const body = JSON.parse(event.body);
    const { fileName, fileType } = body;
    
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowedTypes.includes(fileType)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Invalid file type. Only JPEG, PNG, and PDF are allowed.' })
      };
    }

    const documentId = crypto.randomUUID();
    const key = \`\${documentId}/\${fileName}\`;

    // Create presigned URL for upload
    const command = new PutObjectCommand({
      Bucket: process.env.BUCKET_NAME,
      Key: key,
      ContentType: fileType,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });

    // Create DynamoDB record
    await dynamodb.send(new PutItemCommand({
      TableName: process.env.TABLE_NAME,
      Item: {
        documentId: { S: documentId },
        status: { S: 'processing' },
        originalFileName: { S: fileName },
        fileFormat: { S: fileType.split('/')[1] },
        createdAt: { S: new Date().toISOString() },
        updatedAt: { S: new Date().toISOString() }
      }
    }));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ documentId, uploadUrl })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};`),
      environment: {
        BUCKET_NAME: documentBucket.bucketName,
        TABLE_NAME: resultsTable.tableName,
      },
      role: lambdaRole,
    });

    const ocrProcessor = new lambda.Function(this, `OcrProcessor${suffix}`, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      timeout: cdk.Duration.minutes(5),
      code: lambda.Code.fromInline(`
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { TextractClient, AnalyzeDocumentCommand } = require('@aws-sdk/client-textract');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBClient, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');

const s3 = new S3Client({});
const textract = new TextractClient({});
const bedrock = new BedrockRuntimeClient({ region: 'us-east-1' });
const dynamodb = new DynamoDBClient({});

exports.handler = async (event) => {
  try {
    const record = event.Records[0];
    const bucketName = record.s3.bucket.name;
    const objectKey = decodeURIComponent(record.s3.object.key.replace(/\\+/g, ' '));
    const documentId = objectKey.split('/')[0];

    // Get file from S3
    const getObjectResponse = await s3.send(new GetObjectCommand({
      Bucket: bucketName,
      Key: objectKey
    }));

    const fileBuffer = await streamToBuffer(getObjectResponse.Body);
    const fileExtension = objectKey.split('.').pop().toLowerCase();

    // Analyze document with Textract
    const textractParams = {
      Document: { Bytes: fileBuffer },
      FeatureTypes: ['FORMS', 'TABLES']
    };

    const textractResponse = await textract.send(new AnalyzeDocumentCommand(textractParams));
    
    // Extract text and key-value pairs
    let extractedText = '';
    const keyValuePairs = {};
    
    textractResponse.Blocks.forEach(block => {
      if (block.BlockType === 'LINE') {
        extractedText += block.Text + '\\n';
      } else if (block.BlockType === 'KEY_VALUE_SET' && block.EntityTypes?.includes('KEY')) {
        const key = getKeyText(block, textractResponse.Blocks);
        const value = getValueText(block, textractResponse.Blocks);
        if (key && value) {
          keyValuePairs[key] = value;
        }
      }
    });

    // Use Bedrock to structure data into JSON
    const prompt = \`Extract key information from this document text and return it as a JSON object with meaningful key-value pairs. Focus on important details like names, dates, amounts, addresses, etc.

Document text:
\${extractedText}

Return only valid JSON without any markdown formatting:\`;

    const bedrockParams = {
      modelId: 'arn:aws:bedrock:us-east-1:${this.account}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0',
      contentType: 'application/json',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    };

    const bedrockResponse = await bedrock.send(new InvokeModelCommand(bedrockParams));
    const responseBody = JSON.parse(new TextDecoder().decode(bedrockResponse.body));
    
    let structuredData = {};
    try {
      // Handle markdown-wrapped JSON
      let jsonText = responseBody.content[0].text;
      const jsonMatch = jsonText.match(/\`\`\`(?:json)?\\n?([\\s\\S]*?)\\n?\`\`\`/);
      if (jsonMatch) {
        jsonText = jsonMatch[1];
      }
      structuredData = JSON.parse(jsonText);
    } catch (e) {
      structuredData = keyValuePairs;
    }

    // Update DynamoDB with extracted data
    await dynamodb.send(new UpdateItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } },
      UpdateExpression: 'SET extractedData = :data, updatedAt = :updated',
      ExpressionAttributeValues: {
        ':data': { S: JSON.stringify(structuredData) },
        ':updated': { S: new Date().toISOString() }
      }
    }));

    return { statusCode: 200, body: 'OCR processing completed' };
  } catch (error) {
    console.error('OCR processing error:', error);
    throw error;
  }
};

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function getKeyText(keyBlock, blocks) {
  const relationships = keyBlock.Relationships || [];
  for (const relationship of relationships) {
    if (relationship.Type === 'CHILD') {
      return relationship.Ids.map(id => {
        const block = blocks.find(b => b.Id === id);
        return block?.Text || '';
      }).join(' ').trim();
    }
  }
  return '';
}

function getValueText(keyBlock, blocks) {
  const relationships = keyBlock.Relationships || [];
  for (const relationship of relationships) {
    if (relationship.Type === 'VALUE') {
      const valueBlock = blocks.find(b => b.Id === relationship.Ids[0]);
      if (valueBlock?.Relationships) {
        return valueBlock.Relationships
          .filter(r => r.Type === 'CHILD')
          .flatMap(r => r.Ids)
          .map(id => blocks.find(b => b.Id === id)?.Text || '')
          .join(' ').trim();
      }
    }
  }
  return '';
}`),
      environment: {
        TABLE_NAME: resultsTable.tableName,
      },
      role: lambdaRole,
    });

    const classifier = new lambda.Function(this, `Classifier${suffix}`, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      timeout: cdk.Duration.minutes(3),
      code: lambda.Code.fromInline(`
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBClient, GetItemCommand, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');

const bedrock = new BedrockRuntimeClient({ region: 'us-east-1' });
const dynamodb = new DynamoDBClient({});

exports.handler = async (event) => {
  try {
    const documentId = event.documentId;

    // Get extracted data from DynamoDB
    const getResponse = await dynamodb.send(new GetItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } }
    }));

    const extractedData = JSON.parse(getResponse.Item.extractedData.S);

    const prompt = \`Classify this document into one of these categories based on its content:
- Dietary Supplement
- Stationery  
- Kitchen Supplies
- Medicine
- Driver License
- Invoice
- W2
- Other

Document data: \${JSON.stringify(extractedData)}

Return only the category name, nothing else:\`;

    const bedrockParams = {
      modelId: 'arn:aws:bedrock:us-east-1:${this.account}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0',
      contentType: 'application/json',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 100,
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    };

    const bedrockResponse = await bedrock.send(new InvokeModelCommand(bedrockParams));
    const responseBody = JSON.parse(new TextDecoder().decode(bedrockResponse.body));
    
    let classification = responseBody.content[0].text.trim();
    
    // Validate classification
    const validCategories = ['Dietary Supplement', 'Stationery', 'Kitchen Supplies', 'Medicine', 'Driver License', 'Invoice', 'W2', 'Other'];
    if (!validCategories.includes(classification)) {
      classification = 'Other';
    }

    // Update DynamoDB
    await dynamodb.send(new UpdateItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } },
      UpdateExpression: 'SET classification = :class, updatedAt = :updated',
      ExpressionAttributeValues: {
        ':class': { S: classification },
        ':updated': { S: new Date().toISOString() }
      }
    }));

    return { statusCode: 200, classification };
  } catch (error) {
    console.error('Classification error:', error);
    throw error;
  }
};`),
      environment: {
        TABLE_NAME: resultsTable.tableName,
      },
      role: lambdaRole,
    });

    const summarizer = new lambda.Function(this, `Summarizer${suffix}`, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      timeout: cdk.Duration.minutes(3),
      code: lambda.Code.fromInline(`
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { DynamoDBClient, GetItemCommand, UpdateItemCommand } = require('@aws-sdk/client-dynamodb');

const bedrock = new BedrockRuntimeClient({ region: 'us-east-1' });
const dynamodb = new DynamoDBClient({});

exports.handler = async (event) => {
  try {
    const documentId = event.documentId;

    // Get data from DynamoDB
    const getResponse = await dynamodb.send(new GetItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } }
    }));

    const extractedData = JSON.parse(getResponse.Item.extractedData.S);
    const classification = getResponse.Item.classification.S;

    const prompt = \`Create a concise summary of this \${classification} document based on the extracted data. Focus on the most important information and key details.

Document data: \${JSON.stringify(extractedData)}

Provide a clear, informative summary:\`;

    const bedrockParams = {
      modelId: 'arn:aws:bedrock:us-east-1:${this.account}:inference-profile/global.anthropic.claude-sonnet-4-20250514-v1:0',
      contentType: 'application/json',
      body: JSON.stringify({
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 500,
        messages: [{
          role: 'user',
          content: prompt
        }]
      })
    };

    const bedrockResponse = await bedrock.send(new InvokeModelCommand(bedrockParams));
    const responseBody = JSON.parse(new TextDecoder().decode(bedrockResponse.body));
    
    const summary = responseBody.content[0].text.trim();

    // Update DynamoDB with final status
    await dynamodb.send(new UpdateItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } },
      UpdateExpression: 'SET summary = :summary, #status = :status, updatedAt = :updated',
      ExpressionAttributeNames: {
        '#status': 'status'
      },
      ExpressionAttributeValues: {
        ':summary': { S: summary },
        ':status': { S: 'completed' },
        ':updated': { S: new Date().toISOString() }
      }
    }));

    return { statusCode: 200, summary };
  } catch (error) {
    console.error('Summarization error:', error);
    throw error;
  }
};`),
      environment: {
        TABLE_NAME: resultsTable.tableName,
      },
      role: lambdaRole,
    });
    const resultsHandler = new lambda.Function(this, `ResultsHandler${suffix}`, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`
const { DynamoDBClient, GetItemCommand } = require('@aws-sdk/client-dynamodb');
const { LambdaClient, InvokeCommand } = require('@aws-sdk/client-lambda');

const dynamodb = new DynamoDBClient({});
const lambdaClient = new LambdaClient({});

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers };
  }

  try {
    const documentId = event.pathParameters.documentId;
    const path = event.path;

    const getResponse = await dynamodb.send(new GetItemCommand({
      TableName: process.env.TABLE_NAME,
      Key: { documentId: { S: documentId } }
    }));

    if (!getResponse.Item) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ error: 'Document not found' })
      };
    }

    const item = getResponse.Item;
    const status = item.status.S;

    if (path.includes('/status/')) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          documentId,
          status,
          currentStep: getCurrentStep(status, item)
        })
      };
    }

    if (path.includes('/results/')) {
      if (status !== 'completed') {
        if (item.extractedData && !item.classification) {
          await triggerProcessing(documentId, 'classification');
        } else if (item.classification && !item.summary) {
          await triggerProcessing(documentId, 'summarization');
        }
        
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({
            documentId,
            status,
            message: 'Processing in progress'
          })
        };
      }

      const result = {
        documentId,
        status,
        extractedData: item.extractedData ? JSON.parse(item.extractedData.S) : null,
        classification: item.classification?.S || null,
        summary: item.summary?.S || null,
        createdAt: item.createdAt?.S
      };

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(result)
      };
    }

    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: 'Invalid endpoint' })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};

function getCurrentStep(status, item) {
  if (status === 'completed') return 'completed';
  if (item.summary) return 'completed';
  if (item.classification) return 'summarization';
  if (item.extractedData) return 'classification';
  return 'ocr';
}

async function triggerProcessing(documentId, type) {
  const functionName = type === 'classification' ? process.env.CLASSIFIER_FUNCTION : process.env.SUMMARIZER_FUNCTION;
  
  await lambdaClient.send(new InvokeCommand({
    FunctionName: functionName,
    InvocationType: 'Event',
    Payload: JSON.stringify({ documentId })
  }));
}`),
      environment: {
        TABLE_NAME: resultsTable.tableName,
        CLASSIFIER_FUNCTION: classifier.functionName,
        SUMMARIZER_FUNCTION: summarizer.functionName,
      },
      role: lambdaRole,
    });

    // S3 trigger for OCR processor
    documentBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.LambdaDestination(ocrProcessor)
    );

    // API Gateway
    const api = new apigateway.RestApi(this, `IdpApi${suffix}`, {
      restApiName: `idp-api-${suffix}`,
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      },
    });

    // API endpoints
    const uploadIntegration = new apigateway.LambdaIntegration(uploadHandler);
    api.root.addResource('upload').addMethod('POST', uploadIntegration);

    const resultsIntegration = new apigateway.LambdaIntegration(resultsHandler);
    const statusResource = api.root.addResource('status');
    statusResource.addResource('{documentId}').addMethod('GET', resultsIntegration);

    const resultsResource = api.root.addResource('results');
    resultsResource.addResource('{documentId}').addMethod('GET', resultsIntegration);

    // Output API Gateway URL
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL',
    });
  }
}
