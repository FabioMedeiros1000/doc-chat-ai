import { useState } from 'react';
import { KeyRound, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useOpenAIApiKey } from '@/hooks/use-openai-api-key';
import { useToast } from '@/hooks/use-toast';

export function OpenAIKeySettings() {
  const [draftKey, setDraftKey] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const { apiKey, hasUserApiKey, maskedApiKey, saveApiKey, clearApiKey } = useOpenAIApiKey();
  const { toast } = useToast();

  const handleSave = () => {
    const normalized = draftKey.trim();

    if (!normalized) {
      setLocalError('Informe uma OpenAI API key valida para ativar o modo de chave propria.');
      return;
    }

    saveApiKey(normalized);
    setDraftKey('');
    setLocalError(null);
    toast({
      title: 'Chave propria ativa',
      description: 'Novos uploads e mensagens passarao a usar sua OpenAI API key nesta sessao.',
    });
  };

  const handleClear = () => {
    clearApiKey();
    setDraftKey('');
    setLocalError(null);
    toast({
      title: 'Chave removida',
      description: 'A aplicacao voltou a usar a chave padrao para novos uploads e mensagens.',
    });
  };

  return (
    <Card className="mb-4">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4" />
              OpenAI API key da sessao
            </CardTitle>
            <CardDescription>
              Opcional. Com chave propria, o chat usa sua credencial e ignora o limite de tokens
              da aplicacao. Sem chave propria, o frontend usa a chave padrao configurada no backend.
            </CardDescription>
          </div>
          <Badge variant={hasUserApiKey ? 'default' : 'outline'}>
            {hasUserApiKey ? 'Chave propria ativa' : 'Usando chave padrao'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
          <div>Chat: com chave propria, o limite de tokens da aplicacao nao se aplica.</div>
          <div>Upload: com chave propria, embeddings usam sua credencial, mas o limite de armazenamento continua igual.</div>
        </div>

        {hasUserApiKey && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm">
            <div className="min-w-0">
              <div className="font-medium text-foreground">Chave ativa nesta sessao</div>
              <div className="truncate text-muted-foreground">{maskedApiKey}</div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleClear}>
              <Trash2 className="mr-2 h-4 w-4" />
              Remover
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-3 md:flex-row">
          <Input
            type="password"
            value={draftKey}
            onChange={(event) => {
              setDraftKey(event.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder={hasUserApiKey ? 'Substituir chave ativa' : 'Cole sua OpenAI API key'}
            autoComplete="off"
          />
          <Button type="button" onClick={handleSave} disabled={!draftKey.trim()}>
            Salvar na sessao
          </Button>
        </div>

        {localError && <div className="text-sm text-destructive">{localError}</div>}
        {!localError && !hasUserApiKey && apiKey === '' && (
          <div className="text-sm text-muted-foreground">
            A chave nao e persistida pelo backend. Ela so sera usada nos requests desta sessao.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
