# WakaTime for Logseq

Plugin do Logseq que envia heartbeats para o WakaTime com base em:

- navegação entre páginas
- atividade de edição em blocos e páginas

## Configuração

1. Instale dependências com `npm install`
2. Gere o build com `npm run build`
3. No Logseq, carregue este diretório como plugin local
4. Abra as configurações do plugin e informe sua `WakaTime API Key`

## Observações

- O plugin tenta detectar a página atual via API do Logseq e faz fallback para a rota do app
- Heartbeats de escrita são enviados com throttling para evitar spam
- Se a API estiver indisponível, os heartbeats ficam em fila local e serão reenviados depois
