# Arquitetura

O Antonieta é um único aplicativo Next.js. No uso local, `docker compose up` sobe a aplicação e o PostgreSQL. Não há configuração de banco nem de Keycloak.

## Banco

As tabelas continuam `users`, `beneficiary`, `ration_stock`, `ration_input`, `distribution` e `audit_logs`. As chaves são inteiras. Dentro do Compose, a aplicação cria as tabelas que ainda não existem e, se não houver nenhum usuário, grava uma conta local. Um banco já populado não é apagado nem tem colunas alteradas.

Fora do Compose, `DATABASE_URL` aponta para o PostgreSQL desejado.

## Autenticação

O acesso usa a tabela `users`, senha bcrypt e JWT HS256. O papel é lido do banco a cada requisição. O cookie leva `Secure` apenas em HTTPS, para o endereço local `http://localhost:3000` funcionar.

## API

As rotas ficam em `/api` e preservam os caminhos, os códigos HTTP e o formato do sistema anterior. A sessão da interface usa o cookie `access_token`. Os testes também aceitam `Authorization: Bearer`.

## Estoque e relatórios

Entradas somam saldo. Distribuições debitam. A alteração de um movimento recalcula o saldo antigo e o novo na mesma transação. Saldo insuficiente ou auditoria que falha desfazem a operação. Relatórios excluem registros com `old = true` e guardam data e hora como relógio local, sem conversão de fuso.
