#!/usr/bin/env python3
"""serve.py: servidor estático do omnix.

Escuta em vários endereços ao mesmo tempo, um por thread:
  - localhost: o navegador do Windows da navi só alcança o WSL (modo mirrored) por loopback
  - IPs do tailnet: os outros dispositivos
Nada na LAN. Se um IP ainda não existe (tailscale subindo), tenta de novo a cada 5s
sem derrubar os outros.

uso: serve.py [--port 8420] [--dir DIR] ENDEREÇO [ENDEREÇO ...]
"""
import argparse
import functools
import http.server
import os
import socket
import threading
import time
import urllib.parse

# fontes não mudam: cache longo, o navegador nem pergunta
IMMUTABLE = ('.woff2',)


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        # não serve dotfiles (.claude/, .git/ ...)
        path = urllib.parse.unquote(self.path.split('?', 1)[0])
        if any(part.startswith('.') for part in path.split('/')):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        if self.path.split('?', 1)[0].endswith(IMMUTABLE):
            self.send_header('Cache-Control', 'public, max-age=31536000, immutable')
        else:
            # html/css/js: sempre revalida (304 se não mudou), então F5 pega edição na hora
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass  # sem log por request no journal


def serve(addr, port, handler):
    family = socket.AF_INET6 if ':' in addr else socket.AF_INET
    server_cls = type('Server', (http.server.ThreadingHTTPServer,), {'address_family': family})
    while True:
        try:
            httpd = server_cls((addr, port), handler)
        except OSError as e:
            print(f'[{addr}]:{port} indisponível ({e.strerror}), tentando de novo em 5s', flush=True)
            time.sleep(5)
            continue
        print(f'servindo em [{addr}]:{port}', flush=True)
        httpd.serve_forever()


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--port', type=int, default=8420)
    p.add_argument('--dir', default=os.path.dirname(os.path.abspath(__file__)))
    p.add_argument('bind', nargs='+')
    a = p.parse_args()

    handler = functools.partial(Handler, directory=a.dir)
    threads = [threading.Thread(target=serve, args=(b, a.port, handler), daemon=True) for b in a.bind]
    for t in threads:
        t.start()
    for t in threads:
        t.join()


if __name__ == '__main__':
    main()
