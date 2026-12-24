"""Gera um único .html com CSS e JavaScript embutidos, para o bloco do Notion ou para enviar por e-mail.
Uso: python3 juntar.py saida.html"""
import re, sys, pathlib
raiz = pathlib.Path(__file__).parent
h = (raiz / 'index.html').read_text('utf8')
h = re.sub(r'<link rel="stylesheet" href="([\w.-]+)">', lambda m: '<style>\n' + (raiz / m[1]).read_text('utf8') + '</style>', h)
h = re.sub(r'<script src="([\w.-]+)"></script>', lambda m: '<script>\n' + (raiz / m[1]).read_text('utf8') + '</script>\n', h)
pathlib.Path(sys.argv[1]).write_text(h, 'utf8')
