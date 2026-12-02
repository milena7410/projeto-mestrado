"""
API REST de referência (Etapa 4 da DSR) — FastAPI + SQLite.
O protótipo de demonstração (pasta translado/) funciona sem backend (estado local);
este serviço é o ponto de partida para a versão integrada ao HCAA.

  pip install fastapi uvicorn
  uvicorn main:app --reload
  Documentação interativa: http://localhost:8000/docs
"""
import hashlib
import os
import sqlite3
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

DB = os.environ.get("TRANSLADO_DB", "translado.db")
SAL = os.environ.get("PULSEIRA_SAL", "troque-este-sal")
app = FastAPI(title="TransLado HCAA API", version="0.1.0")


def conn():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c


@app.on_event("startup")
def init():
    if not os.path.exists(DB):
        with conn() as c, open(os.path.join(os.path.dirname(__file__), "schema.sql")) as f:
            c.executescript(f.read())


def agora():
    return datetime.now(timezone.utc).isoformat()


def hash_pulseira(codigo: str) -> str:
    return hashlib.sha256((SAL + codigo.strip()).encode()).hexdigest()


def evento(c, tid, tipo, ator, via, detalhe=None):
    c.execute("INSERT INTO evento_translado(translado_id,tipo,ts,ator_id,via,detalhe) VALUES (?,?,?,?,?,?)", (tid, tipo, agora(), ator, via, detalhe))


class NovaSolicitacao(BaseModel):
    paciente_id: str
    destino_id: str
    prioridade: Literal["emergencia", "urgente", "eletivo"]
    recursos: list[str] = []
    motivo: str = ""
    solicitante_id: str


class Leitura(BaseModel):
    codigo_pulseira: str
    ator_id: str
    via: Literal["scan", "manual"] = "scan"


@app.post("/translados")
def solicitar(s: NovaSolicitacao):
    with conn() as c:
        p = c.execute("SELECT * FROM paciente WHERE id=?", (s.paciente_id,)).fetchone()
        if not p:
            raise HTTPException(404, "Paciente não encontrado")
        origem = c.execute("SELECT setor_id FROM leito WHERE id=?", (p["leito_id"],)).fetchone()
        carga = c.execute("SELECT COUNT(*) FROM translado WHERE status IN ('solicitado','aceito','em_transito')").fetchone()[0]
        tid = f"T{int(datetime.now().timestamp() * 1000)}"
        c.execute(
            "INSERT INTO translado(id,paciente_id,origem_id,destino_id,prioridade,recursos,motivo,solicitante_id,status,carga_na_solicitacao) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (tid, s.paciente_id, origem[0] if origem else "PA", s.destino_id, s.prioridade, "|".join(s.recursos), s.motivo, s.solicitante_id, "solicitado", carga),
        )
        evento(c, tid, "SOLICITADO", s.solicitante_id, "manual")
        return {"id": tid, "carga": carga}


@app.post("/translados/{tid}/aceite")
def aceitar(tid: str, transportador_id: str):
    with conn() as c:
        n = c.execute("UPDATE translado SET status='aceito', transportador_id=? WHERE id=? AND status='solicitado'", (transportador_id, tid)).rowcount
        if not n:
            raise HTTPException(409, "Translado não está aguardando transportador")
        evento(c, tid, "ACEITO", transportador_id, "manual")
    return {"ok": True}


def _validar_pulseira(c, tid, leitura: Leitura):
    t = c.execute("SELECT t.*, p.pulseira_hash FROM translado t JOIN paciente p ON p.id=t.paciente_id WHERE t.id=?", (tid,)).fetchone()
    if not t:
        raise HTTPException(404, "Translado não encontrado")
    if hash_pulseira(leitura.codigo_pulseira) != t["pulseira_hash"]:
        evento(c, tid, "LEITURA_INVALIDA", leitura.ator_id, leitura.via, "pulseira divergente")
        raise HTTPException(422, "Pulseira não corresponde ao paciente do translado")
    return t


@app.post("/translados/{tid}/inicio")
def iniciar(tid: str, leitura: Leitura):
    with conn() as c:
        _validar_pulseira(c, tid, leitura)
        c.execute("UPDATE translado SET status='em_transito' WHERE id=?", (tid,))
        evento(c, tid, "INICIADO", leitura.ator_id, leitura.via)
    return {"ok": True}


@app.post("/translados/{tid}/chegada")
def chegada(tid: str, leitura: Leitura):
    with conn() as c:
        _validar_pulseira(c, tid, leitura)
        c.execute("UPDATE translado SET status='concluido' WHERE id=?", (tid,))
        evento(c, tid, "CHEGADA", leitura.ator_id, leitura.via)
    return {"ok": True}


@app.post("/translados/{tid}/cancelamento")
def cancelar(tid: str, ator_id: str, motivo: Optional[str] = None):
    with conn() as c:
        c.execute("UPDATE translado SET status='cancelado' WHERE id=? AND status IN ('solicitado','aceito')", (tid,))
        evento(c, tid, "CANCELADO", ator_id, "manual", motivo)
    return {"ok": True}


@app.get("/translados/ativos")
def ativos():
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM translado WHERE status IN ('solicitado','aceito','em_transito')")]


@app.get("/translados/{tid}/eventos")
def eventos(tid: str):
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT tipo, ts, ator_id, via, detalhe FROM evento_translado WHERE translado_id=? ORDER BY ts", (tid,))]


@app.get("/dataset")
def dataset():
    """Base anonimizada para treinamento do módulo preditivo."""
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM vw_dataset_translado")]
