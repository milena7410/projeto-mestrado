-- Modelo relacional de referência (Etapa 2 da DSR) — PostgreSQL/SQLite
-- Princípio: eventos imutáveis (append-only) garantem auditabilidade e formam o dataset da IA.

CREATE TABLE setor (
  id          VARCHAR(10) PRIMARY KEY,
  nome        VARCHAR(80)  NOT NULL,
  andar       INTEGER      NOT NULL,          -- -1 = subsolo, 0 = térreo
  bloco       VARCHAR(5)   NOT NULL,
  tipo        VARCHAR(20)  NOT NULL CHECK (tipo IN ('emergencia','internacao','uti','cirurgia','exame','ambulatorio')),
  coordenador VARCHAR(80)                     -- responsável mapeado na Etapa 1
);

CREATE TABLE leito (
  id                 VARCHAR(20) PRIMARY KEY,
  setor_id           VARCHAR(10) NOT NULL REFERENCES setor(id),
  quarto             VARCHAR(10) NOT NULL,
  capacidade_quarto  INTEGER     NOT NULL DEFAULT 1,
  isolamento         BOOLEAN     NOT NULL DEFAULT FALSE,
  status             VARCHAR(15) NOT NULL CHECK (status IN ('livre','higienizacao','ocupado','bloqueado'))
);

-- Identificação do paciente: apenas pseudônimo + hash do código da pulseira.
-- Nome/CPF permanecem no sistema de origem do hospital (minimização — LGPD art. 6º, III).
CREATE TABLE paciente (
  id               VARCHAR(20) PRIMARY KEY,   -- pseudônimo interno
  pulseira_hash    CHAR(64)    NOT NULL UNIQUE, -- SHA-256 (código + sal)
  sexo             CHAR(1)     NOT NULL CHECK (sexo IN ('F','M')),
  faixa_etaria     VARCHAR(10),
  especialidade    VARCHAR(20),
  isolamento       BOOLEAN     NOT NULL DEFAULT FALSE,
  leito_id         VARCHAR(20) REFERENCES leito(id)
);

CREATE TABLE usuario (
  id      VARCHAR(20) PRIMARY KEY,
  perfil  VARCHAR(15) NOT NULL CHECK (perfil IN ('solicitante','maqueiro','destino','nir','gestao')),
  setor_id VARCHAR(10) REFERENCES setor(id)
);

CREATE TABLE translado (
  id                    VARCHAR(20) PRIMARY KEY,
  paciente_id           VARCHAR(20) NOT NULL REFERENCES paciente(id),
  origem_id             VARCHAR(10) NOT NULL REFERENCES setor(id),
  destino_id            VARCHAR(10) NOT NULL REFERENCES setor(id),
  prioridade            VARCHAR(12) NOT NULL CHECK (prioridade IN ('emergencia','urgente','eletivo')),
  recursos              VARCHAR(80),
  motivo                VARCHAR(80),
  solicitante_id        VARCHAR(20) REFERENCES usuario(id),
  transportador_id      VARCHAR(20) REFERENCES usuario(id),
  status                VARCHAR(12) NOT NULL CHECK (status IN ('solicitado','aceito','em_transito','concluido','cancelado')),
  carga_na_solicitacao  INTEGER,
  previsao_espera_min   REAL,               -- saída do modelo no momento da solicitação
  previsao_transito_min REAL,
  modelo_versao         VARCHAR(20)
);

CREATE TABLE evento_translado (            -- append-only (trilha de auditoria)
  id           INTEGER PRIMARY KEY,
  translado_id VARCHAR(20) NOT NULL REFERENCES translado(id),
  tipo         VARCHAR(20) NOT NULL CHECK (tipo IN ('SOLICITADO','ACEITO','INICIADO','CHEGADA','CANCELADO','LEITURA_INVALIDA')),
  ts           TIMESTAMP   NOT NULL,
  ator_id      VARCHAR(20),
  via          VARCHAR(10) NOT NULL CHECK (via IN ('scan','manual','sistema')),
  detalhe      VARCHAR(200)
);
CREATE INDEX ix_evento_translado ON evento_translado(translado_id, ts);

-- Visão analítica: base de treinamento (anonimizada) para o módulo preditivo
CREATE VIEW vw_dataset_translado AS
SELECT t.id, t.origem_id, t.destino_id, t.prioridade, t.recursos, t.carga_na_solicitacao,
       s.ts AS solicitado_em,
       (julianday(i.ts) - julianday(s.ts)) * 1440 AS espera_min,
       (julianday(c.ts) - julianday(i.ts)) * 1440 AS transito_min
FROM translado t
JOIN evento_translado s ON s.translado_id = t.id AND s.tipo = 'SOLICITADO'
JOIN evento_translado i ON i.translado_id = t.id AND i.tipo = 'INICIADO'
JOIN evento_translado c ON c.translado_id = t.id AND c.tipo = 'CHEGADA'
WHERE t.status = 'concluido';
