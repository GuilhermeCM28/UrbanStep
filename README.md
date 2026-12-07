# urbanStep

Loja de tênis com API REST em Node.js/Express e banco PostgreSQL. O frontend da loja é servido pela própria API.

## Executar localmente

1. Copie `.env.example` para `.env`.
2. Inicie os serviços com `docker compose up --build`.
3. Acesse a loja em `http://localhost:3333` e a documentação da API em `http://localhost:3333/docs`.

O catálogo, as marcas, as categorias e o estoque são carregados pela API. A finalização cria um cadastro e registra um pedido; o backend atual não processa pagamentos.
A página pública `/drops.html` lista automaticamente os drops cadastrados pela administração.
O perfil de cliente fica em `/perfil.html` e reúne itens salvos, pedidos e reservas de drops.

Para habilitar login, configure `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `SESSION_SECRET` no `.env`.
Use uma chave aleatória com pelo menos 32 caracteres para `SESSION_SECRET`. O painel administrativo
fica em `http://localhost:3333/admin.html`; operações administrativas exigem a sessão do administrador.

## Publicar na Vercel com Supabase

1. Crie um projeto PostgreSQL no Supabase e, no SQL Editor, execute `banco/init/urbanstep.sql` em um banco novo. O script apaga tabelas existentes antes de recriá-las.
   Para um banco já existente, aplique também `banco/migrations/20261207_create_itens_salvos.sql` no SQL Editor para habilitar a lista de itens salvos.
2. Importe este repositório na Vercel e defina **Root Directory** como `api`. O Express será publicado como uma Vercel Function; os arquivos em `api/public` serão servidos pela CDN.
3. Nas variáveis de ambiente da Vercel, configure:
   - `DATABASE_URL`: string **Transaction pooler** do Supabase, obtida em **Connect**. Mantenha-a como segredo; não a coloque no repositório.
   - `DB_SSL=true`
   - `DB_POOL_MAX=1`
   - Se os logs mostrarem erro de certificado (`SELF_SIGNED_CERT_IN_CHAIN`), baixe o certificado raiz em **Supabase → Database Settings → SSL Configuration → Download Certificate** e cadastre o conteúdo PEM na variável secreta `DB_SSL_CA`. A validação do certificado permanece ativa; não use `rejectUnauthorized=false`.
   - `ADMIN_EMAIL` e `ADMIN_PASSWORD`: credenciais do administrador do painel.
   - `SESSION_SECRET`: chave aleatória com pelo menos 32 caracteres. Gere-a localmente (por exemplo,
     `openssl rand -hex 32`) e cadastre-a como variável secreta na Vercel.
4. Faça o deploy e valide `/health`, `/produtos` e `/docs` no domínio gerado.

A loja permite cadastro/login de clientes para registrar pedidos; o perfil mostra pedidos, reservas e
itens salvos. Pedidos, reservas, itens salvos, trocas e alertas ficam restritos aos dados do cliente
autenticado. O painel está disponível em `/admin.html`.

O projeto também mantém o modo local: `npm run dev` e Docker usam as variáveis `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` e `DB_PORT` do `.env`.
