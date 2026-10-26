FROM postgres:16-alpine

# Os scripts de init/ (urbanstep.sql) rodam em ordem alfabética, e SÓ na primeira subida
# (volume vazio). Para reaplicar: docker compose down -v
COPY init/ /docker-entrypoint-initdb.d/
