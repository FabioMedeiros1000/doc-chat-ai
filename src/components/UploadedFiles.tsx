import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listFiles, type FileMeta } from '@/services/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText, FileType, File, FolderOpen, RefreshCw, Loader2 } from 'lucide-react';

export function UploadedFiles() {
  const userHash = useMemo(() => {
    let stored = localStorage.getItem('userHash');
    if (!stored) {
      stored = crypto.randomUUID();
      localStorage.setItem('userHash', stored);
    }
    return stored;
  }, []);

  const { data, isLoading, isError, isFetching, refetch } = useQuery<FileMeta[]>({
    queryKey: ['uploadedFiles', userHash],
    queryFn: () => listFiles(userHash),
    staleTime: 1000 * 60,
  });

  const formatSize = (bytes: number) => {
    if (!Number.isFinite(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  };

  const formatDate = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString();
  };

  const getFileType = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') return { label: 'PDF', Icon: FileText };
    if (ext === 'docx') return { label: 'DOCX', Icon: FileType };
    if (ext === 'txt') return { label: 'TXT', Icon: File };
    return { label: ext ? ext.toUpperCase() : 'FILE', Icon: FileText };
  };

  const headerSubtitle = isLoading
    ? 'Carregando...'
    : `${data.length} ${data.length === 1 ? 'arquivo' : 'arquivos'}`;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <FolderOpen className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="text-sm font-semibold text-foreground">Seus documentos</div>
            <div className="text-xs text-muted-foreground">{headerSubtitle}</div>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => refetch()}>
          {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="sr-only">Atualizar</span>
        </Button>
      </div>

      {isLoading && (
        <div className="p-4 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="p-4 text-sm text-destructive">
          Falha ao obter arquivos.{' '}
          <button onClick={() => refetch()} className="underline">
            Tentar novamente
          </button>
        </div>
      )}

      {!isLoading && !isError && data.length === 0 && (
        <div className="p-6 text-sm text-muted-foreground">Nenhum arquivo enviado.</div>
      )}

      {!isLoading && !isError && data.length > 0 && (
        <div className="p-3">
          <ul className="max-h-[280px] flex gap-4 overflow-y-auto pr-1 scrollbar-thin">
            {data.map((f) => {
              const type = getFileType(f.name);
              const Icon = type.Icon;
              return (
                <li
                  key={f.id}
                  className={cn(
                    'flex items-center gap-3 rounded-lg border border-border bg-card/50 px-3 py-2'
                  )}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-medium text-foreground truncate">{f.name}</div>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0.5">
                        {type.label}
                      </Badge>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default UploadedFiles;
