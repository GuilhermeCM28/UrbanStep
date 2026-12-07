# urbanStep

Loja de tênis com API REST em Node.js/Express e banco PostgreSQL. O frontend da loja é servido pela própria API.

## Executar localmente

1. Copie `.env.example` para `.env`.
2. Inicie os serviços com `docker compose up --build`.
3. Acesse a loja em `http://localhost:3333` e a documentação da API em `http://localhost:3333/docs`.

O catálogo, as marcas, as categorias e o estoque são carregados pela API. A finalização cria um cadastro e registra um pedido; o backend atual não processa pagamentos.
A página pública `/drops.html` lista automaticamente os drops cadastrados pela administração.
O perfil de cliente fica em `/perfil.html` e reúne itens salvos, pedidos e reservas de drops.

### Login único e administração

- **Login:** todos os perfis entram por `/login.html` (entrar ou criar conta). Depois do login, o usuário volta
  para a página de origem ou para a página inicial, e o site se ajusta ao perfil: o cliente vê **Minha conta** e
  a equipe vê o botão **Administração** no cabeçalho. O administrador principal continua definido por
  `ADMIN_EMAIL`/`ADMIN_PASSWORD`; as demais contas vêm da tabela `usuarios`.
- **Administração:** `/admin.html` reúne tudo em uma única página com menu lateral: *Visão geral*, *Usuários*
  (`#usuarios`), *Perfis* (`#perfis`) e *Operações da API* (`#operacoes`), além de atalhos para cadastrar tênis e
  drops na loja. Cada seção só aparece se o perfil tiver a permissão correspondente
  (`frontend:admin.panel`, `frontend:admin.users`, `frontend:admin.profiles`).
- As URLs antigas `/admin-profile.html` e `/admin-profiles.html` redirecionam para as seções equivalentes.
- O perfil de cliente fica restrito ao que um usuário comum precisa: comprar, salvar produtos, reservar e
  cancelar reservas, pedir trocas, gerenciar os próprios alertas e medidas. Excluir a conta, alterar ou apagar
  reservas e trocas e listar alertas disparáveis são operações exclusivas da equipe.

### Organização do frontend (`api/public`)

```
public/
  index.html, drops.html, perfil.html, login.html, admin.html   páginas
  styles.css, drops.css, perfil.css, admin.css                  estilos
  js/core/    http.js (cliente da API), auth.js (sessão, permissões, redirecionamentos),
              header.js (cabeçalho por perfil), dom.js (utilitários de interface)
  js/pages/   store.js, drops.js, account.js, login.js           um módulo por página
  js/admin/   main.js (navegação), users.js, profiles.js, operations.js, permission-picker.js
```

Os scripts são módulos ES nativos (sem etapa de build). Execute os testes com `npm test` dentro de `api/`.
As permissões padrão ficam nas tabelas `perfis`, `programas` e `programa_perfil`. A tabela `usuario_programa` registra as permissões específicas de cada usuário; o acesso efetivo é a interseção das permissões individuais com as do perfil. Remover uma permissão do perfil revoga o acesso de todos os usuários associados, e adicionar uma permissão ao perfil não a concede automaticamente às contas existentes.
Para alterar o acesso individual, use a seção **Usuários** da administração; para alterar o limite de permissões de cada perfil, use a seção **Perfis**.
Para criar um perfil e conceder operações, cadastre o perfil com `tipo_perfil` `staff` ou `customer` e associe os programas desejados:

```sql
INSERT INTO perfis (codigo, nome_perfil, tipo_perfil)
VALUES ('catalog_manager', 'Gerente de catálogo', 'staff');

INSERT INTO programa_perfil (id_perfil, id_programa)
SELECT perfil.id_perfil, programa.id_programa
FROM perfis perfil
JOIN programas programa ON programa.codigo IN (
  'backend:POST:/produtos',
  'frontend:catalog.product.create'
)
WHERE perfil.codigo = 'catalog_manager';
```

Para atribuir o perfil a uma conta existente, atualize `usuarios.perfil_id` com o `id_perfil` correspondente.

Para habilitar login, configure `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `SESSION_SECRET` no `.env`.
Use uma chave aleatória com pelo menos 32 caracteres para `SESSION_SECRET`. O `docker-compose.yml` repassa
essas variáveis para a API. Entre em `http://localhost:3333/login.html` e use o botão **Administração** do cabeçalho.

## Publicar na Vercel com Supabase

1. Crie um projeto PostgreSQL no Supabase e, no SQL Editor, execute `banco/init/urbanstep.sql`, `banco/migrations/20261207_create_program_permissions.sql`, `banco/migrations/20261207_create_user_program_permissions.sql`, `banco/migrations/20261207_add_profile_permission_management.sql` , `banco/migrations/20261208_unify_admin_pages.sql` e `banco/migrations/20261208_restrict_customer_permissions.sql` em um banco novo. O script de inicialização apaga tabelas existentes antes de recriá-las.
   Para um banco já existente, aplique as migrações ainda pendentes na ordem: `banco/migrations/20261207_create_itens_salvos.sql`, `banco/migrations/20261207_add_produto_imagem_url.sql`, `banco/migrations/20261207_create_program_permissions.sql`, `banco/migrations/20261207_create_user_program_permissions.sql`, `banco/migrations/20261207_add_profile_permission_management.sql` , `banco/migrations/20261208_unify_admin_pages.sql` e `banco/migrations/20261208_restrict_customer_permissions.sql`. A migração de permissões individuais preserva os usuários existentes; a última cria o catálogo de rotas por tipo de perfil e habilita a gestão de perfis.
2. Importe este repositório na Vercel e defina **Root Directory** como `api`. O Express será publicado como uma Vercel Function; os arquivos em `api/public` serão servidos pela CDN.
3. Nas variáveis de ambiente da Vercel, configure:
   - `DATABASE_URL`: string **Transaction pooler** do Supabase, obtida em **Connect**. Mantenha-a como segredo; não a coloque no repositório.
   - `DB_SSL=true`
   - `DB_POOL_MAX=1`
   - Se os logs mostrarem erro de certificado (`SELF_SIGNED_CERT_IN_CHAIN`), baixe o certificado raiz em **Supabase → Database Settings → SSL Configuration → Download Certificate** e cadastre o conteúdo PEM na variável secreta `DB_SSL_CA`. A validação do certificado permanece ativa; não use `rejectUnauthorized=false`.
   - `ADMIN_EMAIL` e `ADMIN_PASSWORD`: credenciais do administrador do painel.
   - `SESSION_SECRET`: chave aleatória com pelo menos 32 caracteres. Gere-a localmente (por exemplo,
     `openssl rand -hex 32`) e cadastre-a como variável secreta na Vercel.
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_STORAGE_BUCKET`: URL do projeto, chave de serviço cadastrada como segredo e nome do bucket público (por padrão, `product-images`). Crie o bucket em **Supabase → Storage**; a chave de serviço fica apenas no servidor e nunca deve ser exposta no frontend.
4. Faça o deploy e valide `/health`, `/produtos` e `/docs` no domínio gerado.

A sacola é mantida durante o login: o visitante clica em **Entrar e finalizar**, entra ou cria a conta e volta
com a sacola aberta para confirmar o pedido. Pedidos, reservas, itens salvos, trocas e alertas ficam restritos
aos dados do cliente autenticado.

O projeto também mantém o modo local: `npm run dev` e Docker usam as variáveis `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` e `DB_PORT` do `.env`.
Perfis com permissão podem cadastrar tênis com estoque e imagens, além de criar drops, diretamente nas telas públicas da loja.
