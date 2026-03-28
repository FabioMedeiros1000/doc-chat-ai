import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FileUpload } from '@/components/FileUpload';
import type { PendingUpload } from '@/types/uploads';

type UploadSectionProps = {
  isUploadExpanded: boolean;
  hasUploadedFile: boolean;
  onToggleExpanded: () => void;
  onUploadSuccess: () => void;
  onUploadQueued: (upload: PendingUpload) => void;
};

export const UploadSection = ({
  isUploadExpanded,
  hasUploadedFile,
  onToggleExpanded,
  onUploadSuccess,
  onUploadQueued,
}: UploadSectionProps) => {
  return (
    <div
      className={cn(
        'transition-all duration-300 ease-in-out',
        isUploadExpanded ? 'mb-4' : 'mb-2'
      )}
    >
      <button
        onClick={onToggleExpanded}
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

      <div
        className={cn(
          'overflow-hidden transition-all duration-300',
          isUploadExpanded ? 'max-h-[400px] opacity-100 mt-3' : 'max-h-0 opacity-0'
        )}
      >
        <FileUpload onUploadSuccess={onUploadSuccess} onUploadQueued={onUploadQueued} />
      </div>
    </div>
  );
};
