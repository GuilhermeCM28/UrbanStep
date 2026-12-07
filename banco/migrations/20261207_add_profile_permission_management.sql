CREATE TABLE IF NOT EXISTS programa_perfil_catalogo (
    tipo_perfil VARCHAR(20) NOT NULL CHECK (tipo_perfil IN ('customer', 'staff')),
    id_programa INTEGER NOT NULL REFERENCES programas(id_programa) ON DELETE CASCADE,
    PRIMARY KEY (tipo_perfil, id_programa)
);

INSERT INTO programas (codigo, nome_programa, url_programa, metodo, tipo, modulo, descricao) VALUES
    ('backend:GET:/admin/profiles', 'Listar perfis', '/admin/profiles', 'GET', 'backend', 'Administração', 'Consultar perfis e quantidade de usuários'),
    ('backend:GET:/admin/profiles/{code}', 'Detalhar perfil', '/admin/profiles/{code}', 'GET', 'backend', 'Administração', 'Consultar rotas disponíveis e permissões do perfil'),
    ('backend:PUT:/admin/profiles/{code}/permissions', 'Atualizar permissões do perfil', '/admin/profiles/{code}/permissions', 'PUT', 'backend', 'Administração', 'Definir permissões de um perfil'),
    ('frontend:admin.profiles', 'Gerenciar perfis', '/admin-profiles.html', 'VIEW', 'frontend', 'Administração', 'Consultar perfis e alterar permissões por perfil')
ON CONFLICT (codigo) DO UPDATE SET
    nome_programa = EXCLUDED.nome_programa,
    url_programa = EXCLUDED.url_programa,
    metodo = EXCLUDED.metodo,
    tipo = EXCLUDED.tipo,
    modulo = EXCLUDED.modulo,
    descricao = EXCLUDED.descricao;

INSERT INTO programa_perfil (id_perfil, id_programa)
SELECT perfil.id_perfil, programa.id_programa
  FROM perfis perfil
 CROSS JOIN programas programa
 WHERE perfil.codigo = 'admin'
   AND programa.codigo IN (
       'backend:GET:/admin/profiles',
       'backend:GET:/admin/profiles/{code}',
       'backend:PUT:/admin/profiles/{code}/permissions',
       'frontend:admin.profiles'
   )
ON CONFLICT DO NOTHING;

INSERT INTO programa_perfil_catalogo (tipo_perfil, id_programa)
SELECT 'customer', programa.id_programa
  FROM programas programa
  JOIN programa_perfil permissao ON permissao.id_programa = programa.id_programa
  JOIN perfis perfil ON perfil.id_perfil = permissao.id_perfil
 WHERE perfil.codigo = 'customer'
ON CONFLICT DO NOTHING;

INSERT INTO programa_perfil_catalogo (tipo_perfil, id_programa)
SELECT 'staff', programa.id_programa
  FROM programas programa
ON CONFLICT DO NOTHING;
