import { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { isLikelyOpenAIKeyError, uploadFile } from '@/services/api';
import type { PendingUpload } from '@/types/uploads';
import { Button } from '@/components/ui/button';
import { useOpenAIApiKey } from '@/hooks/use-openai-api-key';
import { cn } from '@/lib/utils';

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';

interface FileUploadProps {
  onUploadSuccess?: () => void;
  onUploadQueued?: (upload: PendingUpload) => void;
}

export function FileUpload({ onUploadSuccess, onUploadQueued }: FileUploadProps) {
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { apiKey, hasUserApiKey } = useOpenAIApiKey();

  const acceptedTypes = '.pdf,.docx,.txt';
  const acceptedTypesDisplay = 'PDF, DOCX, TXT';

  const handleFileSelect = (file: File | null) => {
    if (file) {
      const extension = file.name.split('.').pop()?.toLowerCase();
      const isValidExtension = ['pdf', 'docx', 'txt'].includes(extension || '');
      
      if (isValidExtension) {
        setSelectedFile(file);
        setStatus('idle');
        setMessage('');
      } else {
        setMessage('Por favor, selecione um arquivo PDF, DOCX, ou TXT');
        setStatus('error');
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    handleFileSelect(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0] || null;
    handleFileSelect(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setStatus('uploading');
    setMessage('');

    let userHash = localStorage.getItem('userHash') || undefined

    if (!userHash) {
      localStorage.setItem('userHash', crypto.randomUUID())

      userHash = localStorage.getItem('userHash')
    }

    const clientId = crypto.randomUUID();

    onUploadQueued?.({
      client_id: clientId,
      name: selectedFile.name,
      status: 'uploading',
    });

    try {
      const response = await uploadFile(selectedFile, userHash, {
        openAIApiKey: apiKey,
      });
      setStatus('success');
      setMessage(response.message || 'File uploaded successfully!');
      onUploadQueued?.({
        client_id: clientId,
        job_id: response.job_id,
        name: selectedFile.name,
        status: response.status ?? 'queued',
      });
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      onUploadSuccess?.();
    } catch (error) {
      const errorMessage = hasUserApiKey && isLikelyOpenAIKeyError(error)
        ? 'Sua OpenAI API key parece invalida ou sem permissao para embeddings. Revise a chave da sessao e tente novamente.'
        : error instanceof Error
          ? error.message
          : 'Failed to upload file';
      setStatus('error');
      setMessage(errorMessage);
      onUploadQueued?.({
        client_id: clientId,
        name: selectedFile.name,
        status: 'failed',
        error_message: errorMessage,
      });
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'uploading':
        return <Loader2 className="w-5 h-5 animate-spin text-primary" />;
      case 'success':
        return <CheckCircle className="w-5 h-5 text-success" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-destructive" />;
      default:
        return null;
    }
  };

  return (
    <div className="w-full animate-fade-in">
      <div
        className={cn(
          "relative rounded-xl p-6 transition-all duration-200 upload-zone",
          isDragOver && "upload-zone-active scale-[1.02]",
          status === 'success' && "border-success bg-success/5",
          status === 'error' && "border-destructive bg-destructive/5"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center gap-4">
          <div className={cn(
            "w-14 h-14 rounded-full flex items-center justify-center transition-colors",
            isDragOver ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}>
            <Upload className="w-6 h-6" />
          </div>
          
          <div className="text-center">
            <p className="font-medium text-foreground">
              {isDragOver ? 'Solte o arquivo' : 'Clique e arraste seu documento aqui'}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              ou clique aqui • {acceptedTypesDisplay}
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={acceptedTypes}
            onChange={handleInputChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>

      {selectedFile && (
        <div className="mt-4 p-4 rounded-lg bg-card border border-border animate-slide-up">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground truncate">{selectedFile.name}</p>
              <p className="text-sm text-muted-foreground">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
            {getStatusIcon()}
          </div>
          
          <Button
            onClick={handleUpload}
            disabled={status === 'uploading'}
            className="w-full mt-4"
          >
            {status === 'uploading' ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload File
              </>
            )}
          </Button>
        </div>
      )}

      {message && (
        <div className={cn(
          "mt-4 p-3 rounded-lg text-sm animate-fade-in flex items-center gap-2",
          status === 'success' && "bg-success/10 text-success",
          status === 'error' && "bg-destructive/10 text-destructive"
        )}>
          {getStatusIcon()}
          {message}
        </div>
      )}
    </div>
  );
}
