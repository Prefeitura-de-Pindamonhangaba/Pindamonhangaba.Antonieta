# Arquitetura

O Antonieta é um único aplicativo Next.js. A interface e a API vivem no mesmo processo e falam com o PostgreSQL que já existe. A connection string em `DATABASE_URL` é o único dado necessário para apontar o sistema ao banco atual.

## Banco

As tabelas continuam `users`, `beneficiary`, `ration_stock`, `ration_input`, `distribution` e `audit_logs`. As chaves são inteiras, como no banco em produção. O Drizzle lê e grava essas colunas. A aplicação não executa migração na subida e não altera tipos.

`bun run db:init` só cria as tabelas que ainda não existem. Em um banco já populado, o comando não apaga dados.

## Autenticação

O acesso usa a tabela `users`, senha bcrypt e JWT HS256. As variáveis continuam `SECRET_KEY`, `ALGORITHM` e `ACCESS_TOKEN_EXPIRE_MINUTES`. O papel é lido do banco a cada requisição.

O padrão institucional pede Keycloak no realm `Pindamonhangaba`. Este sistema não usa Keycloak: a identidade já está em `users`, e o pedido foi manter o banco plug and play. `KEYCLOAK_ENABLED` fica `false`. Ligar essa variável faz a leitura de ambiente falhar, para não existir um segundo caminho de login.

## API

As rotas ficam em `/api` e preservam os caminhos, os códigos HTTP e o formato do sistema anterior. A sessão da interface usa o cookie `access_token`. Os testes também aceitam `Authorization: Bearer`.

## Estoque e relatórios

Entradas somam saldo. Distribuições debitam. A alteração de um movimento recalcula o saldo antigo e o novo na mesma transação. Saldo insuficiente ou auditoria que falha desfazem a operação. Relatórios excluem registros com `old = true` e guardam data e hora como relógio local, sem conversão de fuso.
