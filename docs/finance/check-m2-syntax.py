"""Inspeção sintática M2: não abre ligação nem executa SQL.
Instalar o analisador com python3 -m pip install pglast antes de executar.
"""
from pathlib import Path
from pglast import parse_sql, parse_plpgsql

proposal = Path(__file__).with_name('m2-seguranca-final-2026-12-01.sql').read_text()
print(f'Instruções SQL analisadas: {len(parse_sql(proposal))}')
print(f'Definições PL/pgSQL analisadas: {len(parse_plpgsql(proposal))}')
print('Só sintaxe. Execução de SQL, migração, email real e testes bancários: NÃO EXECUTADOS.')
