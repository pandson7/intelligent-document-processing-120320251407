import React, { useState, useEffect } from 'react';

const API_BASE_URL = 'https://roa5x44pue.execute-api.us-east-1.amazonaws.com/prod';

interface ProcessingStatusProps {
  documentId: string;
  onProcessingComplete: (result: any) => void;
}

interface StatusResponse {
  documentId: string;
  status: string;
  currentStep: string;
}

const ProcessingStatus: React.FC<ProcessingStatusProps> = ({ documentId, onProcessingComplete }) => {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const steps = [
    { key: 'ocr', label: 'OCR Processing', description: 'Extracting text and data from document' },
    { key: 'classification', label: 'Classification', description: 'Categorizing document type' },
    { key: 'summarization', label: 'Summarization', description: 'Generating document summary' },
    { key: 'completed', label: 'Complete', description: 'Processing finished successfully' }
  ];

  const checkStatus = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/status/${documentId}`);
      if (!response.ok) {
        throw new Error('Failed to check status');
      }
      
      const statusData = await response.json();
      setStatus(statusData);

      if (statusData.status === 'completed') {
        // Get final results
        const resultsResponse = await fetch(`${API_BASE_URL}/results/${documentId}`);
        if (resultsResponse.ok) {
          const results = await resultsResponse.json();
          onProcessingComplete(results);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check status');
    }
  };

  useEffect(() => {
    checkStatus();
    const interval = setInterval(checkStatus, 3000); // Poll every 3 seconds
    return () => clearInterval(interval);
  }, [documentId]);

  const getCurrentStepIndex = () => {
    if (!status) return 0;
    return steps.findIndex(step => step.key === status.currentStep);
  };

  const currentStepIndex = getCurrentStepIndex();

  return (
    <div className="processing-container">
      <h2>Processing Document</h2>
      <p className="document-id">Document ID: {documentId}</p>

      {error && (
        <div className="error-message">
          <p>{error}</p>
        </div>
      )}

      <div className="progress-steps">
        {steps.map((step, index) => (
          <div 
            key={step.key}
            className={`step ${index <= currentStepIndex ? 'active' : ''} ${index === currentStepIndex ? 'current' : ''}`}
          >
            <div className="step-indicator">
              {index < currentStepIndex ? '✓' : index + 1}
            </div>
            <div className="step-content">
              <h4>{step.label}</h4>
              <p>{step.description}</p>
            </div>
          </div>
        ))}
      </div>

      {status && (
        <div className="status-info">
          <p><strong>Status:</strong> {status.status}</p>
          <p><strong>Current Step:</strong> {status.currentStep}</p>
        </div>
      )}

      <div className="processing-animation">
        <div className="spinner"></div>
        <p>Processing your document...</p>
      </div>
    </div>
  );
};

export default ProcessingStatus;
