# Guia do Usuário — Zendesk Exporter

Este guia explica, de forma prática, como usar o Zendesk Exporter quando você recebe o aplicativo já compilado para o seu sistema operacional.

## O que é este aplicativo?

O Zendesk Exporter é uma ferramenta de linha de comando para exportar dados do Zendesk para arquivos locais.

Ele pode gerar:

- Relatórios de tickets em CSV.
- Relatórios de tickets em JSON.
- Relatórios de usuários em CSV.
- Exportações completas ou compactas de usuários.
- Exportações incrementais de tickets com logs de resumo e retomada.

O caso de uso mais comum é gerar um relatório CSV informando:

- O tipo de dado: `tickets` ou `users`.
- A data inicial.
- A data final.
- O campo de data usado no filtro: criação ou atualização.
- O caminho do arquivo de saída.

## O que você precisa receber

Você deve receber um arquivo executável compatível com seu sistema operacional.

Exemplos de nomes:

- Linux: `zendesk-exporter-linux-x64`
- Windows: `zendesk-exporter-windows-x64.exe`
- macOS Apple Silicon: `zendesk-exporter-darwin-arm64`
- macOS Intel: `zendesk-exporter-darwin-x64`

Você também precisa criar um arquivo chamado `.env` com suas credenciais do Zendesk.

## Como organizar os arquivos

Crie uma pasta para o aplicativo. Coloque o executável e o arquivo `.env` nessa mesma pasta.

Exemplo no Linux ou macOS:

```text
zendesk-exporter/
  zendesk-exporter-linux-x64
  .env
  reports/
```

Exemplo no Windows:

```text
zendesk-exporter/
  zendesk-exporter-windows-x64.exe
  .env
  reports/
```

A pasta `reports/` é opcional. Ela será usada nos exemplos para guardar os arquivos gerados.

## Como criar o arquivo .env

Na mesma pasta do executável, crie um arquivo chamado `.env`.

Para relatórios via CLI, o conteúdo mínimo é:

```env
ZENDESK_SUBDOMAIN=sua-empresa
ZENDESK_EMAIL=seu-email@empresa.com
ZENDESK_API_TOKEN=seu-token-da-api
```

Exemplo:

```env
ZENDESK_SUBDOMAIN=minhaempresa
ZENDESK_EMAIL=admin@minhaempresa.com
ZENDESK_API_TOKEN=1234567890abcdef
```

Se a URL do seu Zendesk for:

```text
https://minhaempresa.zendesk.com
```

Então o valor de `ZENDESK_SUBDOMAIN` deve ser apenas:

```env
ZENDESK_SUBDOMAIN=minhaempresa
```

Não coloque `https://` nem `.zendesk.com` nesse campo.

## Como obter o token da API

No Zendesk:

1. Acesse o Admin Center.
2. Vá em Apps and integrations.
3. Vá em APIs.
4. Abra Zendesk API.
5. Crie ou copie um API token.
6. Coloque esse token no campo `ZENDESK_API_TOKEN` do arquivo `.env`.

Não compartilhe seu arquivo `.env`, pois ele contém credenciais de acesso.

## Primeiro uso no Linux

Entre na pasta onde está o executável:

```bash
cd zendesk-exporter
```

Se necessário, dê permissão de execução:

```bash
chmod +x ./zendesk-exporter-linux-x64
```

Veja a ajuda do comando:

```bash
./zendesk-exporter-linux-x64 report --help
```

## Primeiro uso no macOS

Entre na pasta onde está o executável:

```bash
cd zendesk-exporter
```

Dê permissão de execução:

```bash
chmod +x ./zendesk-exporter-darwin-arm64
```

Se o seu arquivo for para Mac Intel, use:

```bash
chmod +x ./zendesk-exporter-darwin-x64
```

Veja a ajuda:

```bash
./zendesk-exporter-darwin-arm64 report --help
```

## Primeiro uso no Windows

Abra o PowerShell na pasta onde está o executável.

Veja a ajuda:

```powershell
.\zendesk-exporter-windows-x64.exe report --help
```

## Comando principal para relatórios

O comando principal é `report`.

Formato geral:

```bash
./zendesk-exporter-linux-x64 report --type <tickets|users> --from <data-inicial> --to <data-final> --date-field <created|updated> --format <csv|json> --output <arquivo>
```

No Windows:

```powershell
.\zendesk-exporter-windows-x64.exe report --type <tickets|users> --from <data-inicial> --to <data-final> --date-field <created|updated> --format <csv|json> --output <arquivo>
```

## Opções do comando report

### --type

Define o tipo de relatório.

Valores aceitos:

- `tickets`
- `users`

Exemplo:

```bash
--type tickets
```

### --from

Define a data inicial do relatório.

Exemplo:

```bash
--from 2026-05-01
```

Também é possível informar data e horário:

```bash
--from 2026-05-01T00:00:00Z
```

### --to

Define a data final do relatório.

Exemplo:

```bash
--to 2026-05-12
```

Para cobrir um dia inteiro com mais precisão, use horário:

```bash
--to 2026-05-12T23:59:59Z
```

### --date-field

Define qual campo de data será usado no filtro.

Valores aceitos:

- `created`: filtra pela data de criação.
- `updated`: filtra pela data de atualização.

Exemplo:

```bash
--date-field created
```

### --format

Define o formato do arquivo de saída.

Valores aceitos:

- `csv`
- `json`

O padrão é `csv`. Se você não informar `--format`, o aplicativo gera CSV.

Importante: JSON é suportado para relatórios de tickets. Para usuários, use CSV.

### --output

Define onde o arquivo será salvo.

Exemplo:

```bash
--output reports/tickets_20260501-20260512.csv
```

Se a pasta não existir, o aplicativo tenta criá-la automaticamente.

## Exemplos de uso

Os exemplos abaixo usam Linux. No Windows, troque:

```bash
./zendesk-exporter-linux-x64
```

por:

```powershell
.\zendesk-exporter-windows-x64.exe
```

No macOS, use o nome do executável recebido, por exemplo:

```bash
./zendesk-exporter-darwin-arm64
```

## Exemplo 1: relatório CSV de tickets por data de criação

Gera um CSV com tickets criados entre 1 de maio de 2026 e 12 de maio de 2026:

```bash
./zendesk-exporter-linux-x64 report \
  --type tickets \
  --from 2026-05-01 \
  --to 2026-05-12 \
  --date-field created \
  --output reports/tickets_20260501-20260512.csv
```

Como `--format` não foi informado, o formato padrão será CSV.

## Exemplo 2: relatório CSV de tickets por data de atualização

Gera um CSV com tickets atualizados no período informado:

```bash
./zendesk-exporter-linux-x64 report \
  --type tickets \
  --from 2026-05-01 \
  --to 2026-05-12 \
  --date-field updated \
  --format csv \
  --output reports/tickets_atualizados_20260501-20260512.csv
```

## Exemplo 3: relatório JSON de tickets

Gera um JSON com tickets atualizados no período informado:

```bash
./zendesk-exporter-linux-x64 report \
  --type tickets \
  --from 2026-05-01 \
  --to 2026-05-12 \
  --date-field updated \
  --format json \
  --output reports/tickets_atualizados_20260501-20260512.json
```

## Exemplo 4: relatório CSV de usuários por data de criação

Gera um CSV com usuários criados no período informado:

```bash
./zendesk-exporter-linux-x64 report \
  --type users \
  --from 2026-01-01 \
  --to 2026-01-31 \
  --date-field created \
  --format csv \
  --output reports/usuarios_criados_20260101-20260131.csv
```

## Exemplo 5: relatório CSV de usuários por data de atualização

Gera um CSV com usuários atualizados no período informado:

```bash
./zendesk-exporter-linux-x64 report \
  --type users \
  --from 2026-01-01T00:00:00Z \
  --to 2026-01-31T23:59:59Z \
  --date-field updated \
  --output reports/usuarios_atualizados_20260101-20260131.csv
```

## Exemplo 6: mesmo relatório no Windows

```powershell
.\zendesk-exporter-windows-x64.exe report --type tickets --from 2026-05-01 --to 2026-05-12 --date-field created --output reports\tickets_20260501-20260512.csv
```

## Campos do CSV de tickets

O CSV padrão de tickets contém as seguintes colunas:

| Campo | Descrição |
| --- | --- |
| `id` | ID do ticket no Zendesk |
| `subject` | Assunto do ticket |
| `status` | Status do ticket |
| `priority` | Prioridade do ticket |
| `type` | Tipo do ticket |
| `request_id` | ID do solicitante do ticket |
| `request_name` | Nome do solicitante do ticket |
| `request_email` | E-mail do solicitante do ticket |
| `assignee_id` | ID do responsável pelo ticket |
| `assignee_name` | Nome do responsável pelo ticket |
| `assignee_email` | E-mail do responsável pelo ticket |
| `created_at` | Data de criação do ticket |
| `updated_at` | Data da última atualização do ticket |
| `tags` | Tags separadas por ` | ` |
| `custom_fields` | Campos customizados no formato `id=value`, separados por ` | ` |
| `url` | URL da API do ticket |

Exemplo de `tags`:

```text
financeiro | vip | urgente
```

Exemplo de `custom_fields`:

```text
12345=gold | 67890=true | 99999=alto
```

Se o aplicativo não conseguir encontrar o solicitante ou o responsável, os campos `request_name`, `request_email`, `assignee_name` ou `assignee_email` ficarão vazios.

## Campos do CSV de usuários

O relatório de usuários em CSV inclui os campos retornados pelo Zendesk para usuários, incluindo informações como:

- ID
- Nome
- E-mail
- Papel do usuário
- Status ativo, verificado ou suspenso
- Organização
- Datas de criação e atualização
- Tags
- Campos customizados

## Uso avançado: exportação via .env

Além do comando `report`, o aplicativo também suporta um modo orientado pelo arquivo `.env`.

Esse modo é útil quando você quer deixar um tipo de exportação fixo no `.env` e executar o aplicativo sem passar argumentos.

## Exportar usuários via .env

Exemplo para exportação completa de usuários:

```env
ZENDESK_SUBDOMAIN=sua-empresa
ZENDESK_EMAIL=seu-email@empresa.com
ZENDESK_API_TOKEN=seu-token-da-api

EXPORT_MODE=full
OUTPUT_FILE=users_export.csv
```

Rodando no Linux:

```bash
./zendesk-exporter-linux-x64
```

Exemplo para exportação compacta de usuários:

```env
ZENDESK_SUBDOMAIN=sua-empresa
ZENDESK_EMAIL=seu-email@empresa.com
ZENDESK_API_TOKEN=seu-token-da-api

EXPORT_MODE=compact
OUTPUT_FILE=users_compact.csv
```

## Exportar tickets via .env

Exemplo para exportar tickets em CSV:

```env
ZENDESK_SUBDOMAIN=sua-empresa
ZENDESK_EMAIL=seu-email@empresa.com
ZENDESK_API_TOKEN=seu-token-da-api

EXPORT_MODE=tickets
TICKET_EXPORT_FORMAT=csv
TICKET_OUTPUT_PATH=tickets_export.csv
TICKET_FAILURE_LOG_DIR=logs/ticket-failures
TICKET_FAILURE_ARCHIVE_DIR=logs/ticket-failures/archived
TICKET_SUMMARY_LOG_DIR=logs/ticket-summaries
TICKET_FILTER_START_DATE=2026-05-01
TICKET_FILTER_END_DATE=2026-05-12
```

Rodando:

```bash
./zendesk-exporter-linux-x64
```

Exemplo para exportar tickets em JSON:

```env
ZENDESK_SUBDOMAIN=sua-empresa
ZENDESK_EMAIL=seu-email@empresa.com
ZENDESK_API_TOKEN=seu-token-da-api

EXPORT_MODE=tickets
TICKET_EXPORT_FORMAT=json
TICKET_JSON_OUTPUT_PATH=tickets_export.json
TICKET_FAILURE_LOG_DIR=logs/ticket-failures
TICKET_FAILURE_ARCHIVE_DIR=logs/ticket-failures/archived
TICKET_SUMMARY_LOG_DIR=logs/ticket-summaries
TICKET_FILTER_START_DATE=2026-05-01
TICKET_FILTER_END_DATE=2026-05-12
```

## Variáveis do arquivo .env

| Variável | Obrigatória? | Descrição |
| --- | --- | --- |
| `ZENDESK_SUBDOMAIN` | Sim | Subdomínio do Zendesk, sem `https://` e sem `.zendesk.com` |
| `ZENDESK_EMAIL` | Sim | E-mail da conta Zendesk usada na API |
| `ZENDESK_API_TOKEN` | Sim | Token da API do Zendesk |
| `EXPORT_MODE` | Não | Modo usado quando você executa sem o comando `report`: `full`, `compact` ou `tickets` |
| `OUTPUT_FILE` | Não | Caminho do CSV de usuários nos modos `full` ou `compact` |
| `TICKET_EXPORT_FORMAT` | Não | Formato de tickets no modo `EXPORT_MODE=tickets`: `csv` ou `json` |
| `TICKET_OUTPUT_PATH` | Não | Caminho do CSV de tickets |
| `TICKET_JSON_OUTPUT_PATH` | Não | Caminho do JSON de tickets |
| `TICKET_FAILURE_LOG_DIR` | Não | Pasta dos logs de falhas para retomada |
| `TICKET_FAILURE_ARCHIVE_DIR` | Não | Pasta para arquivar logs de falhas resolvidos |
| `TICKET_SUMMARY_LOG_DIR` | Não | Pasta dos resumos de execução |
| `TICKET_FILTER_START_DATE` | Não | Data inicial para exportação incremental de tickets |
| `TICKET_FILTER_END_DATE` | Não | Data final para filtrar tickets |
| `TICKET_FILTER_STATUS` | Não | Status desejado, como `open`, `pending`, `solved` ou `closed` |

## Diferença entre report e EXPORT_MODE=tickets

Use `report` quando quiser gerar um relatório pontual filtrando por data de criação ou atualização.

Exemplo:

```bash
./zendesk-exporter-linux-x64 report --type tickets --from 2026-05-01 --to 2026-05-12 --date-field created --output reports/tickets.csv
```

Use `EXPORT_MODE=tickets` quando quiser usar o fluxo incremental de tickets, com logs de falha, resumo de execução e possibilidade de retomada em execuções futuras.

## Dicas importantes

- Guarde o arquivo `.env` com cuidado. Ele contém credenciais.
- Não envie o `.env` por e-mail, chat ou sistemas públicos.
- Use nomes de arquivos com datas para facilitar organização.
- Crie uma pasta `reports/` para guardar relatórios gerados.
- Se um comando falhar por credenciais inválidas, revise `ZENDESK_EMAIL` e `ZENDESK_API_TOKEN`.
- Se um comando falhar por subdomínio inválido, revise `ZENDESK_SUBDOMAIN`.
- Se houver rate limit do Zendesk, o aplicativo aguarda e tenta novamente automaticamente.

## Problemas comuns

### O comando diz que as credenciais são inválidas

Verifique:

- Se `ZENDESK_EMAIL` está correto.
- Se `ZENDESK_API_TOKEN` está correto.
- Se o token ainda está ativo no Zendesk.
- Se o usuário tem permissão para acessar os dados.

### O comando diz que o subdomínio é inválido

Verifique se você informou apenas o subdomínio.

Correto:

```env
ZENDESK_SUBDOMAIN=minhaempresa
```

Incorreto:

```env
ZENDESK_SUBDOMAIN=https://minhaempresa.zendesk.com
```

### O arquivo foi gerado, mas está vazio ou só tem cabeçalho

Possíveis causas:

- Não há dados no período informado.
- O campo escolhido em `--date-field` não corresponde ao que você queria filtrar.
- A data final está muito restritiva.

Tente ampliar o período ou trocar `--date-field created` por `--date-field updated`.

### Quero incluir o dia final inteiro

Prefira informar data e horário:

```bash
--from 2026-05-01T00:00:00Z --to 2026-05-12T23:59:59Z
```

Isso evita dúvidas sobre o horário considerado na data final.
