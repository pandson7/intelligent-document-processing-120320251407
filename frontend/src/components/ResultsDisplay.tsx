import React from 'react';

interface ProcessingResult {
  documentId: string;
  status: string;
  extractedData?: any;
  classification?: string;
  summary?: string;
  createdAt?: string;
}

interface ResultsDisplayProps {
  result: ProcessingResult;
  onReset: () => void;
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result, onReset }) => {
  const formatExtractedData = (data: any) => {
    if (!data) return 'No data extracted';
    
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return data;
      }
    }

    return Object.entries(data).map(([key, value]) => (
      <div key={key} className="data-item">
        <strong>{key}:</strong> {String(value)}
      </div>
    ));
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown';
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="results-container">
      <div className="results-header">
        <h2>Processing Complete</h2>
        <button className="reset-button" onClick={onReset}>
          Process Another Document
        </button>
      </div>

      <div className="results-content">
        <div className="result-section">
          <h3>Document Information</h3>
          <div className="info-grid">
            <div className="info-item">
              <strong>Document ID:</strong> {result.documentId}
            </div>
            <div className="info-item">
              <strong>Status:</strong> 
              <span className={`status ${result.status}`}>{result.status}</span>
            </div>
            <div className="info-item">
              <strong>Processed:</strong> {formatDate(result.createdAt)}
            </div>
          </div>
        </div>

        <div className="result-section">
          <h3>Classification</h3>
          <div className="classification-result">
            <span className="category-badge">
              {result.classification || 'Not classified'}
            </span>
          </div>
        </div>

        <div className="result-section">
          <h3>Extracted Data</h3>
          <div className="extracted-data">
            {formatExtractedData(result.extractedData)}
          </div>
        </div>

        <div className="result-section">
          <h3>Summary</h3>
          <div className="summary-content">
            <p>{result.summary || 'No summary available'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResultsDisplay;
