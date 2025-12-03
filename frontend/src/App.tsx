import React, { useState } from 'react';
import './App.css';
import DocumentUpload from './components/DocumentUpload';
import ProcessingStatus from './components/ProcessingStatus';
import ResultsDisplay from './components/ResultsDisplay';

interface ProcessingResult {
  documentId: string;
  status: string;
  extractedData?: any;
  classification?: string;
  summary?: string;
  createdAt?: string;
}

function App() {
  const [currentDocument, setCurrentDocument] = useState<string | null>(null);
  const [processingResult, setProcessingResult] = useState<ProcessingResult | null>(null);

  const handleUploadSuccess = (documentId: string) => {
    setCurrentDocument(documentId);
    setProcessingResult(null);
  };

  const handleProcessingComplete = (result: ProcessingResult) => {
    setProcessingResult(result);
  };

  const handleReset = () => {
    setCurrentDocument(null);
    setProcessingResult(null);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Intelligent Document Processing</h1>
        <p>Upload documents for automated OCR, classification, and summarization</p>
      </header>

      <main className="App-main">
        {!currentDocument && (
          <DocumentUpload onUploadSuccess={handleUploadSuccess} />
        )}

        {currentDocument && !processingResult && (
          <ProcessingStatus 
            documentId={currentDocument}
            onProcessingComplete={handleProcessingComplete}
          />
        )}

        {processingResult && (
          <ResultsDisplay 
            result={processingResult}
            onReset={handleReset}
          />
        )}
      </main>
    </div>
  );
}

export default App;
