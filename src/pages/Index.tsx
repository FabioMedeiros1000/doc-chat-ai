import { useState } from 'react';
import { Header } from '@/components/Header';
import { FileUpload } from '@/components/FileUpload';
import { UploadedFiles } from '@/components/UploadedFiles';
import { Chat } from '@/components/Chat';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PendingUpload } from '@/types/uploads';

const Index = () => {
  const [isUploadExpanded, setIsUploadExpanded] = useState(true);
  const [hasUploadedFile, setHasUploadedFile] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);

  const handleUploadSuccess = () => {
    setHasUploadedFile(true);
    // Collapse upload section after successful upload
    setTimeout(() => setIsUploadExpanded(false), 1500);
  };

  const handleUploadQueued = (upload: PendingUpload) => {
    setPendingUploads((prev) => {
      const index = prev.findIndex((item) => item.client_id === upload.client_id);
      if (index === -1) return [...prev, upload];
      const next = [...prev];
      next[index] = { ...next[index], ...upload };
      return next;
    });
  };

  const handlePendingResolved = (clientId: string) => {
    setPendingUploads((prev) => prev.filter((item) => item.client_id !== clientId));
  };

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <Header />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="container mx-auto px-4 py-4 flex flex-col h-full max-w-4xl">
          {/* Upload Section */}
          <div className={cn(
            "transition-all duration-300 ease-in-out",
            isUploadExpanded ? "mb-4" : "mb-2"
          )}>
            <button
              onClick={() => setIsUploadExpanded(!isUploadExpanded)}
              className="w-full flex items-center justify-between p-3 rounded-lg bg-card border border-border hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">Faça o upload dos seus documentos</span>
                {hasUploadedFile && (
                  <span className="text-xs bg-success/10 text-success px-2 py-0.5 rounded-full">
                    Ready
                  </span>
                )}
              </div>
              {isUploadExpanded ? (
                <ChevronUp className="w-5 h-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="w-5 h-5 text-muted-foreground" />
              )}
            </button>
            
            <div className={cn(
              "overflow-hidden transition-all duration-300",
              isUploadExpanded ? "max-h-[400px] opacity-100 mt-3" : "max-h-0 opacity-0"
            )}>
              <FileUpload onUploadSuccess={handleUploadSuccess} onUploadQueued={handleUploadQueued} />
            </div>
          </div>

          <div className="mb-4">
            <UploadedFiles pendingUploads={pendingUploads} onPendingResolved={handlePendingResolved} />
          </div>

          {/* Chat Section */}
          <div className="flex-1 bg-card rounded-xl border border-border flex flex-col min-h-0 overflow-hidden">
            <Chat />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
