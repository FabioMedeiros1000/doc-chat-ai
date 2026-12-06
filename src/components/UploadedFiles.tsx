import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { deleteFile, listFiles, reindexFile, type FileMeta } from '@/services/api';
import { useLLMSettings } from '@/hooks/use-llm-settings';
import type { PendingUpload } from '@/types/uploads';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FileText, FileType, File, FolderOpen, RefreshCw, Loader2, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';

interface UploadedFilesProps {
  pendingUploads?: PendingUpload[];
  onPendingResolved?: (clientId: string) => void;
  selectedDocumentIds: string[];
  onSelectedDocumentIdsChange: (ids: string[]) => void;
  onReadyDocumentIdsChange?: (ids: string[]) => void;
}

type DisplayFile = FileMeta & { client_id?: string };

export function UploadedFiles({
  pendingUploads = [],
  onPendingResolved,
  selectedDocumentIds,
  onSelectedDocumentIdsChange,
  onReadyDocumentIdsChange,
}: UploadedFilesProps) {
  const [isFileExpanded, setIsFileExpanded] = useState(true);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const pendingCountRef = useRef(pendingUploads.length);

  const userHash = useMemo(() => {
    let stored = localStorage.getItem('userHash');
    if (!stored) {
      stored = crypto.randomUUID();
      localStorage.setItem('userHash', stored);
    }
    return stored;
  }, []);

  const { settings } = useLLMSettings();

  const { data, isLoading, isError, isFetching, error, refetch } = useQuery<FileMeta[], Error>({
    // A compatibilidade muda quando o modelo de embedding escolhido muda
    queryKey: ['uploadedFiles', userHash, settings?.provider, settings?.embeddingModel],
    queryFn: () => listFiles(userHash, { llm: settings }),
    staleTime: 1000 * 60,
    refetchInterval: (query) => {
      const items = (query.state.data as FileMeta[] | undefined) ?? [];
      const hasProcessing = items.some((item) => (item.status ?? 'ready') === 'processing');
      const hasPendingActive = pendingUploads.some((pending) => pending.status !== 'failed');
      return hasProcessing || hasPendingActive ? 3000 : false;
    },
  });

  const normalizedFiles = useMemo(
    () =>
      (data ?? []).map((file) => ({
        ...file,
        status: file.status ?? 'ready',
      })),
    [data]
  );

  const mergedFiles = useMemo<DisplayFile[]>(() => {
    if (pendingUploads.length === 0) return normalizedFiles;

    const serverJobIds = new Set<string>();
    const resolvedNames = new Set<string>();

    normalizedFiles.forEach((file) => {
      if (file.job_id) serverJobIds.add(file.job_id);
      if (file.status && file.status !== 'processing') {
        resolvedNames.add(file.name);
      }
    });

    const pendingItems = pendingUploads
      .filter((pending) => {
        if (pending.job_id && serverJobIds.has(pending.job_id)) return false;
        if (resolvedNames.has(pending.name)) return false;
        return true;
      })
      .map<DisplayFile>((pending) => ({
        client_id: pending.client_id,
        job_id: pending.job_id,
        name: pending.name,
        status: pending.status ?? 'queued',
        error_message: pending.error_message,
      }));

    const merged = [...pendingItems, ...normalizedFiles];
    const statusOrder: Record<'uploading' | 'queued' | 'processing' | 'failed' | 'ready', number> = {
      uploading: 0,
      queued: 1,
      processing: 2,
      failed: 3,
      ready: 4,
    };

    return merged.sort((a, b) => {
      const aStatus = a.status ?? 'ready';
      const bStatus = b.status ?? 'ready';
      const diff = statusOrder[aStatus] - statusOrder[bStatus];
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }, [normalizedFiles, pendingUploads]);

  const readyFiles = useMemo(
    () => mergedFiles.filter((file) => file.status === 'ready' && Boolean(file.id) && file.compatible !== false),
    [mergedFiles]
  );

  const incompatibleCount = useMemo(
    () => mergedFiles.filter((file) => file.status === 'ready' && file.compatible === false).length,
    [mergedFiles]
  );

  const readyDocumentIds = useMemo(
    () => readyFiles.map((file) => file.id as string),
    [readyFiles]
  );

  const selectedReadyCount = useMemo(
    () => selectedDocumentIds.filter((id) => readyDocumentIds.includes(id)).length,
    [readyDocumentIds, selectedDocumentIds]
  );

  const allReadySelected = readyDocumentIds.length > 0 && selectedReadyCount === readyDocumentIds.length;

  useEffect(() => {
    if (pendingUploads.length === 0) return;

    const resolvedJobIds = new Set<string>();
    const resolvedNames = new Set<string>();

    normalizedFiles.forEach((file) => {
      if (file.status && file.status !== 'processing') {
        if (file.job_id) resolvedJobIds.add(file.job_id);
        resolvedNames.add(file.name);
      }
    });

    pendingUploads.forEach((pending) => {
      const isResolvedByJob = pending.job_id ? resolvedJobIds.has(pending.job_id) : false;
      if (isResolvedByJob || resolvedNames.has(pending.name)) {
        onPendingResolved?.(pending.client_id);
      }
    });
  }, [normalizedFiles, pendingUploads, onPendingResolved]);

  useEffect(() => {
    if (pendingUploads.length > pendingCountRef.current) {
      refetch();
    }
    pendingCountRef.current = pendingUploads.length;
  }, [pendingUploads.length, refetch]);

  useEffect(() => {
    onReadyDocumentIdsChange?.(readyDocumentIds);
  }, [onReadyDocumentIdsChange, readyDocumentIds]);

  useEffect(() => {
    const validSelection = selectedDocumentIds.filter((id) => readyDocumentIds.includes(id));
    if (validSelection.length !== selectedDocumentIds.length) {
      onSelectedDocumentIdsChange(validSelection);
    }
  }, [onSelectedDocumentIdsChange, readyDocumentIds, selectedDocumentIds]);

  const toggleDocumentSelection = (fileId: string, checked: boolean) => {
    if (checked) {
      onSelectedDocumentIdsChange([...selectedDocumentIds, fileId]);
      return;
    }
    onSelectedDocumentIdsChange(selectedDocumentIds.filter((id) => id !== fileId));
  };

  const selectAllReady = () => {
    onSelectedDocumentIdsChange(readyDocumentIds);
  };

  const clearSelection = () => {
    onSelectedDocumentIdsChange([]);
  };


  const handleDelete = async (fileId: string) => {
    setDeleteError(null);
    setDeletingIds((prev) => ({ ...prev, [fileId]: true }));
    try {
      await deleteFile(fileId, userHash);
      await refetch();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Falha ao excluir arquivo.');
    } finally {
      setDeletingIds((prev) => {
        const next = { ...prev };
        delete next[fileId];
        return next;
      });
    }
  };
  const handleReindex = async (fileId: string) => {
    setDeleteError(null);
    setDeletingIds((prev) => ({ ...prev, [fileId]: true }));
    try {
      await reindexFile(fileId, userHash, { llm: settings });
      await refetch();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Falha ao reindexar arquivo.');
    } finally {
      setDeletingIds((prev) => {
        const next = { ...prev };
        delete next[fileId];
        return next;
      });
    }
  };

  const getFileType = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') return { label: 'PDF', Icon: FileText };
    if (ext === 'docx') return { label: 'DOCX', Icon: FileType };
    if (ext === 'txt') return { label: 'TXT', Icon: File };
    return { label: ext ? ext.toUpperCase() : 'FILE', Icon: FileText };
  };

  const displayCount = mergedFiles.length;
  const headerSubtitle = isLoading && displayCount === 0
    ? 'Carregando...'
    : `${displayCount} ${displayCount === 1 ? 'arquivo' : 'arquivos'}`;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div
        className={cn(
          'flex items-center justify-between px-4 py-3',
          isFileExpanded ? 'border-b border-border' : 'border-b-0'
        )}
      >
        <button
          type="button"
          onClick={() => setIsFileExpanded(!isFileExpanded)}
          className="flex justify-between min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className='flex gap-4'>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <FolderOpen className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">Seus documentos</div>
              <div className="text-xs text-muted-foreground">{headerSubtitle}</div>
            </div>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={(event) => {
                event.stopPropagation();
                refetch();
              }}
            >
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span className="sr-only">Atualizar</span>
            </Button>
            {isFileExpanded ? (
              <ChevronUp className="ml-auto h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronDown className="ml-auto h-5 w-5 text-muted-foreground" />
            )}
          </div>
        </button>
      </div>

      <div
        className={cn(
          'overflow-hidden transition-all duration-300',
          isFileExpanded ? 'max-h-[420px] opacity-100' : 'max-h-0 opacity-0'
        )}
      >
        {isLoading && mergedFiles.length === 0 && (
          <div className="p-4 space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}

        {!isLoading && isError && (
          <div className="p-4 text-sm text-destructive">
            {error?.message || 'Falha ao obter arquivos.'}{' '}
            <button onClick={() => refetch()} className="underline">
              Tentar novamente
            </button>
          </div>
        )}

        {!isLoading && !isError && deleteError && (
          <div className="px-4 pt-4 text-sm text-destructive">{deleteError}</div>
        )}

        {!isLoading && !isError && mergedFiles.length === 0 && (
          <div className="p-6 text-sm text-muted-foreground">Nenhum arquivo enviado.</div>
        )}

        {!isLoading && !isError && mergedFiles.length > 0 && (
          <div className="p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <div className="text-xs text-muted-foreground">
                {selectedReadyCount > 0
                  ? `${selectedReadyCount} documento(s) selecionado(s)`
                  : readyDocumentIds.length > 0
                    ? 'Nenhum documento selecionado (chat usara todos os compativeis)'
                    : 'Nenhum documento compativel com o modelo atual'}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={selectAllReady}
                  disabled={readyDocumentIds.length === 0 || allReadySelected}
                >
                  Selecionar todos
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearSelection}
                  disabled={selectedReadyCount === 0}
                >
                  Limpar
                </Button>
              </div>
            </div>
            {incompatibleCount > 0 && (
              <div className="mb-3 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                {incompatibleCount === 1
                  ? '1 documento foi indexado com outro modelo de embedding e nao entra nas respostas.'
                  : `${incompatibleCount} documentos foram indexados com outro modelo de embedding e nao entram nas respostas.`}{' '}
                Reindexe para voltar a consulta-los.
              </div>
            )}
            <ul className="max-h-[280px] divide-y divide-border overflow-y-auto rounded-lg border border-border scrollbar-thin">
              {mergedFiles.map((f, index) => {
                const type = getFileType(f.name);
                const Icon = type.Icon;
                const status = f.status ?? 'ready';
                const canDelete = status === 'ready' && Boolean(f.id);
                const isDeleting = Boolean(f.id && deletingIds[f.id]);
                const isIncompatible = status === 'ready' && f.compatible === false;
                const canSelect = status === 'ready' && Boolean(f.id) && !isIncompatible;
                const isSelected = Boolean(f.id && selectedDocumentIds.includes(f.id));
                const statusLabel =
                  status === 'uploading'
                    ? 'Enviando...'
                    : status === 'queued'
                      ? 'Na fila'
                      : status === 'processing'
                        ? 'Processando...'
                        : status === 'failed'
                          ? 'Falhou'
                          : 'Pronto';
                const statusVariant =
                  status === 'queued' || status === 'processing' || status === 'uploading'
                    ? 'secondary'
                    : status === 'failed'
                      ? 'destructive'
                      : 'outline';
                return (
                  <li
                    key={f.id ?? f.job_id ?? f.client_id ?? f.name}
                    className="px-3 py-2 hover:bg-muted/40"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${f.name}`}
                        checked={isSelected}
                        disabled={!canSelect}
                        onChange={(event) => toggleDocumentSelection(f.id as string, event.target.checked)}
                        className="h-4 w-4 shrink-0 rounded border-input"
                      />
                      <div
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10',
                          isIncompatible && 'opacity-60'
                        )}
                      >
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div
                        className={cn(
                          'min-w-0 flex-1 cursor-default truncate text-sm font-medium text-foreground',
                          isIncompatible && 'opacity-60'
                        )}
                        title={f.name}
                      >
                        {f.name}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline" className="hidden px-1.5 py-0.5 text-[10px] sm:inline-flex">
                          {type.label}
                        </Badge>
                        {isIncompatible ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="secondary" className="cursor-help px-1.5 py-0.5 text-[10px]">
                                Modelo antigo
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-[260px] text-xs">
                              <div>Indexado com {f.embedding_model}. Não entra nas respostas.</div>
                              {f.recommend_reupload && (
                                <div className="mt-1">
                                  Pode ter trechos faltando: prefira excluir e enviar de novo.
                                </div>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <Badge variant={statusVariant} className="px-1.5 py-0.5 text-[10px]">
                            {statusLabel}
                          </Badge>
                        )}
                        {status === 'uploading' && (
                          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                        )}
                        {isIncompatible && f.id && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => handleReindex(f.id as string)}
                            className="h-7 px-2 text-xs"
                          >
                            Reindexar
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={isDeleting}
                            onClick={() => handleDelete(f.id as string)}
                            className="h-7 w-7"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">
                              {isDeleting ? 'Excluindo...' : 'Excluir'}
                            </span>
                          </Button>
                        )}
                      </div>
                    </div>
                    {status === 'ready' && f.error_message && (
                      <div className="mt-1 pl-[3.75rem] text-xs text-destructive">{f.error_message}</div>
                    )}
                    {status === 'failed' && (
                      <div className="mt-1 pl-[3.75rem] text-xs text-destructive">
                        {f.error_message || 'Falha ao processar o arquivo.'}
                        {f.client_id && (
                          <button
                            type="button"
                            onClick={() => onPendingResolved?.(f.client_id as string)}
                            className="ml-2 text-muted-foreground underline"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default UploadedFiles;
