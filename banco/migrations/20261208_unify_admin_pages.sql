-- As páginas administrativas foram unificadas em /admin.html (seções por âncora)
-- e o login passou a ser único em /login.html. Atualiza as URLs exibidas nas permissões.
UPDATE programas SET url_programa = '/admin.html#inicio',
       descricao = 'Acessar a administração centralizada'
 WHERE codigo = 'frontend:admin.panel';

UPDATE programas SET url_programa = '/admin.html#usuarios'
 WHERE codigo = 'frontend:admin.users';

UPDATE programas SET url_programa = '/admin.html#perfis'
 WHERE codigo = 'frontend:admin.profiles';
