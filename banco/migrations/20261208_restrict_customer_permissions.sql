-- Remove do perfil de cliente as rotas que não fazem sentido para um usuário comum.
-- Essas operações passam a ser exclusivas da equipe:
--   * excluir a conta (apaga o cadastro e o histórico);
--   * alterar ou apagar reservas (o cliente cancela pelo PATCH /reservas/{id}/status);
--   * alterar ou apagar trocas (apagar uma troca liberaria uma nova troca grátis);
--   * listar alertas disparáveis (rotina interna de notificação).
-- As permissões saem do perfil, do catálogo de perfis de cliente (para não serem
-- concedidas de novo pela administração) e das permissões individuais dos clientes.
BEGIN;

CREATE TEMP TABLE permissoes_somente_equipe (codigo VARCHAR(120) PRIMARY KEY) ON COMMIT DROP;

INSERT INTO permissoes_somente_equipe (codigo) VALUES
    ('backend:DELETE:/usuarios/{id}'),
    ('backend:PUT:/reservas/{id}'),
    ('backend:DELETE:/reservas/{id}'),
    ('backend:PUT:/trocas/{id}'),
    ('backend:DELETE:/trocas/{id}'),
    ('backend:GET:/alertas/disparaveis');

DELETE FROM programa_perfil permissao
 USING perfis perfil, programas programa, permissoes_somente_equipe restrita
 WHERE permissao.id_perfil = perfil.id_perfil
   AND permissao.id_programa = programa.id_programa
   AND programa.codigo = restrita.codigo
   AND perfil.tipo_perfil = 'customer';

DELETE FROM programa_perfil_catalogo catalogo
 USING programas programa, permissoes_somente_equipe restrita
 WHERE catalogo.id_programa = programa.id_programa
   AND programa.codigo = restrita.codigo
   AND catalogo.tipo_perfil = 'customer';

DELETE FROM usuario_programa permissao
 USING usuarios usuario, perfis perfil, programas programa, permissoes_somente_equipe restrita
 WHERE permissao.usuario_id = usuario.id
   AND usuario.perfil_id = perfil.id_perfil
   AND permissao.id_programa = programa.id_programa
   AND programa.codigo = restrita.codigo
   AND perfil.tipo_perfil = 'customer';

COMMIT;
