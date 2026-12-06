import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { Message, type MessageData } from "./Message";
import {
  ApiError,
  deleteChatHistory,
  getChatHistory,
  parseApiUtcDate,
  streamChatMessage,
  type ChatHistoryItem,
  type ChatProgress,
} from "@/services/api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLLMSettings } from "@/hooks/use-llm-settings";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const CHAT_HISTORY_QUERY_KEY = "chatHistory";

function getUserHash(): string | null {
  return localStorage.getItem("userHash");
}

function normalizeRole(role: ChatHistoryItem["role"]): MessageData["role"] {
  return role === "user" ? "user" : "ai";
}

function mapHistoryToMessages(items: ChatHistoryItem[]): MessageData[] {
  return items.map((item) => ({
    id: String(item.id),
    role: normalizeRole(item.role),
    content: item.content,
    timestamp: parseApiUtcDate(item.created_at),
  }));
}

function getFriendlySendError(error: unknown): string {
  if (error instanceof ApiError && error.message.toLowerCase().includes("invalid documentids")) {
    return "Um ou mais documentos selecionados nao estao mais disponiveis. Atualize a lista de arquivos e tente novamente.";
  }

  // Erros de chave (401) e de limite (429) ja chegam da API com texto explicativo
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Nao foi possivel enviar sua pergunta. Tente novamente.";
}

function listDocuments(names: string[]): string {
  if (names.length === 0) return "seus documentos";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names[0]} e mais ${names.length - 1}`;
}

function describeProgress(progress: ChatProgress | null): string {
  switch (progress?.stage) {
    case "searching":
      return `Buscando em ${listDocuments(progress.documents)}...`;
    case "analyzing":
      return progress.documents.length > 0
        ? `Analisando os trechos encontrados em ${listDocuments(progress.documents)}...`
        : "Nenhum trecho encontrado...";
    case "searching_again":
      return "Procurando de novo com outros termos...";
    case "writing":
      return "Escrevendo a resposta...";
    default:
      return "Entendendo sua pergunta...";
  }
}

type ChatProps = {
  selectedDocumentIds: string[];
};

export function Chat({ selectedDocumentIds }: ChatProps) {
  const [input, setInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [progress, setProgress] = useState<ChatProgress | null>(null);
  const [partialAnswer, setPartialAnswer] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { settings } = useLLMSettings();
  const userHash = getUserHash();

  const {
    data: history = [],
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    error: historyError,
    refetch: refetchHistory,
    isFetching: isHistoryFetching,
  } = useQuery<ChatHistoryItem[], Error>({
    queryKey: [CHAT_HISTORY_QUERY_KEY, userHash],
    queryFn: () => getChatHistory(userHash as string),
    enabled: Boolean(userHash),
    staleTime: 1000 * 30,
  });

  const sendMutation = useMutation({
    mutationFn: ({
      question,
      currentUserHash,
    }: {
      question: string;
      currentUserHash: string;
    }) =>
      streamChatMessage(
        question,
        currentUserHash,
        {
          onStatus: (next) => {
            setProgress(next);
            setPartialAnswer("");
          },
          onToken: (text) => setPartialAnswer((current) => current + text),
        },
        { llm: settings, documentIds: selectedDocumentIds },
      ),
    onMutate: () => {
      setProgress(null);
      setPartialAnswer("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (currentUserHash: string) => deleteChatHistory(currentUserHash),
  });

  const persistedMessages = useMemo(
    () => mapHistoryToMessages(history),
    [history],
  );

  const combinedMessages = useMemo(() => {
    if (!pendingQuestion) return persistedMessages;

    const pendingMessage: MessageData = {
      id: `pending-${pendingQuestion}`,
      role: "user",
      content: pendingQuestion,
      timestamp: new Date(),
      isPending: true,
    };

    return [...persistedMessages, pendingMessage];
  }, [pendingQuestion, persistedMessages]);

  const isSending = sendMutation.isPending;
  const isDeleting = deleteMutation.isPending;
  const hasPersistedHistory = persistedMessages.length > 0;
  const isBusy = isSending || isDeleting;

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    // Só acompanha as mensagens novas se a pessoa estiver perto do fim
    stickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [combinedMessages, isBusy, chatError, isHistoryLoading, progress, partialAnswer]);

  const submitQuestion = async () => {
    const question = input.trim();
    if (!question || isBusy) return;

    const currentUserHash = getUserHash();

    if (!currentUserHash) {
      const message = "Primeiro envie um documento para iniciar o chat.";
      setChatError(message);
      toast({
        title: "Chat indisponivel",
        description: message,
        variant: "destructive",
      });
      return;
    }

    setChatError(null);
    stickToBottomRef.current = true;
    setPendingQuestion(question);
    setInput("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      await sendMutation.mutateAsync({ question, currentUserHash });
      await queryClient.invalidateQueries({
        queryKey: [CHAT_HISTORY_QUERY_KEY, currentUserHash],
      });
      await refetchHistory();
      setPendingQuestion(null);
    } catch (error) {
      setPendingQuestion(null);
      setInput(question);
      setChatError(getFriendlySendError(error));
    }
  };

  const handleDeleteChat = async () => {
    const currentUserHash = getUserHash();

    if (!currentUserHash || isBusy) return;

    setChatError(null);

    try {
      await deleteMutation.mutateAsync(currentUserHash);
      setPendingQuestion(null);
      setInput("");
      setIsDeleteDialogOpen(false);
      queryClient.setQueryData<ChatHistoryItem[]>(
        [CHAT_HISTORY_QUERY_KEY, currentUserHash],
        [],
      );
      await queryClient.invalidateQueries({
        queryKey: [CHAT_HISTORY_QUERY_KEY, currentUserHash],
      });
      await refetchHistory();
      toast({
        title: "Chat apagado",
        description: "O historico deste usuario foi removido com sucesso.",
      });
    } catch (error) {
      setChatError(
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel apagar o chat. Tente novamente.",
      );
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);

    const textarea = e.target;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 150)}px`;
  };

  const isEmpty =
    !userHash || (!isHistoryLoading && combinedMessages.length === 0);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div
        ref={messagesContainerRef}
        onScroll={handleMessagesScroll}
        className="flex-1 min-h-0 overflow-y-auto p-4 scrollbar-thin"
      >
        {isHistoryLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <div>
              <h3 className="text-lg font-medium text-foreground">
                Carregando conversa
              </h3>
              <p className="text-muted-foreground">
                Buscando o historico salvo deste usuario.
              </p>
            </div>
          </div>
        ) : isHistoryError ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center py-12">
            <div className="rounded-full bg-destructive/10 p-4 text-destructive">
              <AlertCircle className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-foreground">
                Falha ao carregar historico
              </h3>
              <p className="max-w-lg text-muted-foreground">
                {historyError?.message ||
                  "Nao foi possivel obter as mensagens salvas."}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => refetchHistory()}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Tentar novamente
            </Button>
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <div className="p-4 rounded-full bg-muted flex items-center justify-center mb-4">
              <MessageSquare className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">
              Comece a conversa
            </h3>
            <p className="text-muted-foreground max-w-lg">
              Primeiro faca o upload dos seus documentos. Depois faca perguntas
              sobre o conteudo contido neles. A IA vai responder com base no
              historico salvo deste usuario.
            </p>
          </div>
        ) : (
          combinedMessages.map((message) => (
            <Message key={message.id} message={message} />
          ))
        )}

        {isSending && (
          <div className="mt-3 flex gap-3 animate-fade-in">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
              <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
            </div>
            <div
              className="max-w-[80%] rounded-2xl rounded-bl-md bg-ai-message px-4 py-3 text-ai-message-foreground"
              aria-live="polite"
            >
              <p className="text-xs opacity-70 break-words">
                {describeProgress(progress)}
              </p>
              {partialAnswer && (
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">
                  {partialAnswer}
                </p>
              )}
            </div>
          </div>
        )}

      </div>

      <div className="border-t border-border p-4 bg-card/50 backdrop-blur-sm">
        <div className="mb-3 text-xs text-muted-foreground">
          {selectedDocumentIds.length > 0
            ? `${selectedDocumentIds.length} documento(s) selecionado(s) para a resposta`
            : "Todos os documentos serao considerados"}
        </div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            {userHash &&
            !isHistoryLoading &&
            !isHistoryError &&
            isHistoryFetching &&
            !isBusy
              ? "Atualizando historico..."
              : isDeleting
                ? "Apagando chat..."
                : null}
          </div>

          {userHash && !isHistoryLoading && hasPersistedHistory && (
            <AlertDialog
              open={isDeleteDialogOpen}
              onOpenChange={setIsDeleteDialogOpen}
            >
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Apagar chat
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Apagar historico do chat?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação remove todo o histórico salvo deste usuário. O
                    chat ficará vazio após a confirmação.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>
                    Cancelar
                  </AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isDeleting}
                    onClick={(event) => {
                      event.preventDefault();
                      void handleDeleteChat();
                    }}
                  >
                    {isDeleting ? "Apagando..." : "Apagar chat"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {chatError && (
          <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {chatError}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitQuestion();
          }}
          className="flex gap-3"
        >
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Faca uma pergunta..."
              disabled={isBusy || isHistoryLoading}
              rows={4}
              className={cn(
                "w-full resize-none rounded-xl border border-input bg-background px-4 py-3 pr-12",
                "text-sm placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                "disabled:opacity-50 disabled:cursor-not-allowed",
                "transition-all duration-200",
              )}
            />
          </div>
          <Button
            type="submit"
            disabled={!input.trim() || isBusy || isHistoryLoading}
            className="h-12 w-12 rounded-xl shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
