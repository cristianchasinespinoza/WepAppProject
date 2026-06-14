-- Ejecutar conectado a la base postgres o template1.
-- En DBeaver: abre una conexion PostgreSQL a localhost:5432 y corre este script.

CREATE DATABASE releva_pro
  WITH
  OWNER = postgres
  ENCODING = 'UTF8'
  LC_COLLATE = 'Spanish_Colombia.1252'
  LC_CTYPE = 'Spanish_Colombia.1252'
  TEMPLATE = template0;

