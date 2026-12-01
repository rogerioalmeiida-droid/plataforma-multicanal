-- A aplicação usa um usuário comum: superusuário ignora o Row-Level Security.
CREATE ROLE app LOGIN PASSWORD 'app' NOSUPERUSER NOBYPASSRLS CREATEDB;
CREATE DATABASE plataforma OWNER app;
