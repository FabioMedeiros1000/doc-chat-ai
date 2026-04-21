import { useState } from "react";
import { Header } from "@/components/Header";
import { OpenAIKeySettings } from "@/components/OpenAIKeySettings";
import { UploadSection } from "@/components/UploadSection";
import { UploadedFiles } from "@/components/UploadedFiles";
import { Chat } from "@/components/Chat";
import type { PendingUpload } from "@/types/uploads";

const Index = () => {
  const [isUploadExpanded, setIsUploadExpanded] = useState(true);
  const [hasUploadedFile, setHasUploadedFile] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [readyDocumentIds, setReadyDocumentIds] = useState<string[]>([]);

  const handleUploadSuccess = () => {
    setHasUploadedFile(true);
    setTimeout(() => setIsUploadExpanded(false), 1500);
  };

  const handleUploadQueued = (upload: PendingUpload) => {
    setPendingUploads((prev) => {
      const index = prev.findIndex(
        (item) => item.client_id === upload.client_id,
      );
      if (index === -1) return [...prev, upload];
      const next = [...prev];
      next[index] = { ...next[index], ...upload };
      return next;
    });
  };

  const handlePendingResolved = (clientId: string) => {
    setPendingUploads((prev) =>
      prev.filter((item) => item.client_id !== clientId),
    );
  };

  const onToggleExpanded = () => {
    setIsUploadExpanded(!isUploadExpanded);
  };

  const handleReadyDocumentIdsChange = (ids: string[]) => {
    setReadyDocumentIds(ids);
    setSelectedDocumentIds((prev) => prev.filter((id) => ids.includes(id)));
  };

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      <Header />

      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="container mx-auto px-4 py-4 flex flex-col h-full max-w-4xl">
          <OpenAIKeySettings />

          <UploadSection
            isUploadExpanded={isUploadExpanded}
            hasUploadedFile={hasUploadedFile}
            onToggleExpanded={onToggleExpanded}
            onUploadSuccess={handleUploadSuccess}
            onUploadQueued={handleUploadQueued}
          />

          <div className="mb-4">
            <UploadedFiles
              pendingUploads={pendingUploads}
              onPendingResolved={handlePendingResolved}
              selectedDocumentIds={selectedDocumentIds}
              onSelectedDocumentIdsChange={setSelectedDocumentIds}
              onReadyDocumentIdsChange={handleReadyDocumentIdsChange}
            />
          </div>

          {/* Chat Section */}
          <div className="flex-1 bg-card rounded-xl border border-border flex flex-col min-h-0 overflow-hidden">
            <Chat
              selectedDocumentIds={selectedDocumentIds.filter((id) =>
                readyDocumentIds.includes(id),
              )}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
