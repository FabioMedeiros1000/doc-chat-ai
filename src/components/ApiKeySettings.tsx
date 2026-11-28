import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLLMSettings } from "@/hooks/use-llm-settings";
import { useToast } from "@/hooks/use-toast";
import { listProviders } from "@/services/api";

type OptionSelectProps = {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

function OptionSelect({ label, value, options, onChange }: OptionSelectProps) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

export function ApiKeySettings() {
  const [draftKey, setDraftKey] = useState("");
  const [providerId, setProviderId] = useState("");
  const [chatModel, setChatModel] = useState("");
  const [embeddingModel, setEmbeddingModel] = useState("");
  const { settings, hasUserApiKey, maskedApiKey, saveSettings, clearSettings } =
    useLLMSettings();
  const { toast } = useToast();

  const { data, isError } = useQuery({
    queryKey: ["llmProviders"],
    queryFn: listProviders,
    staleTime: Infinity,
  });

  const provider = data?.providers.find(
    (item) => item.id === (providerId || data.default_provider),
  );
  const selectedChatModel = chatModel || provider?.chat_models[0] || "";
  const selectedEmbeddingModel = embeddingModel || provider?.embedding_models[0] || "";
  const activeProviderLabel =
    data?.providers.find((item) => item.id === settings?.provider)?.label ?? settings?.provider;

  const handleProviderChange = (value: string) => {
    setProviderId(value);
    setChatModel("");
    setEmbeddingModel("");
  };

  const handleSave = () => {
    if (!draftKey.trim() || !provider) return;

    saveSettings({
      provider: provider.id,
      apiKey: draftKey,
      chatModel: selectedChatModel,
      embeddingModel: selectedEmbeddingModel,
    });
    setDraftKey("");
    toast({
      title: "Chave propria ativa",
      description: `Novos uploads e mensagens usarao sua chave da ${provider.label} nesta sessao.`,
    });
  };

  const handleClear = () => {
    clearSettings();
    setDraftKey("");
    toast({
      title: "Chave removida",
      description: "A aplicacao voltou a usar os modelos padrao.",
    });
  };

  return (
    <Card className="mb-4">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4" />
              Chave de API
            </CardTitle>
            <CardDescription>
              Use sua própria chave para escolher os modelos e não depender do limite gratuito
            </CardDescription>
          </div>
          <Badge variant={hasUserApiKey ? "default" : "outline"}>
            {hasUserApiKey ? "Chave própria ativa" : "Usando chave padrão"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {settings && (
          <>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm">
              <div className="min-w-0">
                <div className="font-medium text-foreground">
                  {activeProviderLabel}: {maskedApiKey}
                </div>
                <div className="truncate text-muted-foreground">
                  Chat: {settings.chatModel}
                </div>
                <div className="truncate text-muted-foreground">
                  Embedding: {settings.embeddingModel}
                </div>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleClear}>
                <Trash2 className="mr-2 h-4 w-4" />
                Remover
              </Button>
            </div>
            <div className="text-xs text-muted-foreground">
              Para trocar a chave ou os modelos, remova a atual e informe a nova.
            </div>
          </>
        )}

        {!settings && provider && data && (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <OptionSelect
                label="Provedor"
                value={provider.id}
                options={data.providers.map((item) => ({ value: item.id, label: item.label }))}
                onChange={handleProviderChange}
              />
              <OptionSelect
                label="Modelo de chat"
                value={selectedChatModel}
                options={asOptions(provider.chat_models)}
                onChange={setChatModel}
              />
              <OptionSelect
                label="Modelo de embedding"
                value={selectedEmbeddingModel}
                options={asOptions(provider.embedding_models)}
                onChange={setEmbeddingModel}
              />
            </div>
            <div className="flex flex-col gap-3 md:flex-row">
              <Input
                type="password"
                value={draftKey}
                onChange={(event) => setDraftKey(event.target.value)}
                placeholder={`Cole sua chave da ${provider.label}`}
                autoComplete="off"
              />
              <Button type="button" onClick={handleSave} disabled={!draftKey.trim()}>
                Salvar na sessão
              </Button>
            </div>
          </div>
        )}

        {!settings && isError && (
          <div className="text-sm text-destructive">
            Não foi possível carregar os provedores. Verifique se a API está no ar.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
