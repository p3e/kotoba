#!/usr/bin/env python3
"""Serve a local audio collection with seeking. Standard library only."""
import argparse
import ipaddress
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

DEFAULT_FOLDER = 'Pimsleur Japanese 1-5'
DEFAULT_ORIGIN = 'https://p3e.github.io'


def make_handler(root, folder, origins, host):
    root = Path(root).resolve()
    prefix = '/' + folder.strip('/') + '/' if folder.strip('/') else '/'

    class Handler(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def permitted(self):
            hostname = urlsplit('http://' + self.headers.get('Host', '')).hostname
            allowed = hostname in {'localhost', '127.0.0.1', '::1', host}
            if not allowed and host == '0.0.0.0':
                try:
                    allowed = ipaddress.ip_address(hostname).is_private
                except (ValueError, TypeError):
                    pass
            if not allowed:
                self.reply(403, b'Host not allowed')
                return False
            origin = self.headers.get('Origin')
            if origin and origin not in origins:
                self.reply(403, b'Origin not allowed; add the app origin with --origin')
                return False
            return True

        def end_headers(self):
            origin = self.headers.get('Origin')
            if origin in origins:
                self.send_header('Access-Control-Allow-Origin', origin)
                self.send_header('Vary', 'Origin')
                self.send_header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Range')
                self.send_header('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges')
                self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('X-Content-Type-Options', 'nosniff')
            super().end_headers()

        def reply(self, status, body=b'', headers=None):
            self.send_response(status)
            self.send_header('Content-Length', str(len(body)))
            for name, value in (headers or {}).items():
                self.send_header(name, value)
            self.end_headers()
            if self.command != 'HEAD' and body:
                self.wfile.write(body)

        def do_OPTIONS(self):
            if self.permitted():
                self.reply(204)

        def do_HEAD(self):
            self.serve(head=True)

        def do_GET(self):
            self.serve()

        def serve(self, head=False):
            if not self.permitted():
                return
            path = unquote(urlsplit(self.path).path)
            if path == '/':
                self.reply(200, json.dumps({'service':'Kotoba local audio','collection':folder}).encode(), {'Content-Type':'application/json'})
                return
            if not path.startswith(prefix):
                self.reply(404, b'Collection not found')
                return
            candidate = (root / path[len(prefix):]).resolve()
            if not candidate.is_relative_to(root) or candidate.suffix.lower() not in {'.mp3', '.pdf'} or not candidate.is_file():
                self.reply(404, b'File not found')
                return
            size = candidate.stat().st_size
            start, end, status = 0, size - 1, 200
            value = self.headers.get('Range', '')
            if value:
                match = re.fullmatch(r'bytes=(\d*)-(\d*)', value)
                if not match or not any(match.groups()):
                    self.reply(416, headers={'Content-Range':f'bytes */{size}'})
                    return
                first, last = match.groups()
                start = int(first) if first else max(0, size - int(last))
                end = min(int(last), size - 1) if first and last else size - 1
                if start >= size or end < start or (not first and int(last) == 0):
                    self.reply(416, headers={'Content-Range':f'bytes */{size}'})
                    return
                status = 206
            length = max(0, end - start + 1)
            self.send_response(status)
            self.send_header('Content-Type', 'audio/mpeg' if candidate.suffix.lower() == '.mp3' else 'application/pdf')
            self.send_header('Content-Length', str(length))
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Cache-Control', 'private, max-age=0, must-revalidate')
            if status == 206:
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.end_headers()
            if head:
                return
            try:
                with candidate.open('rb') as stream:
                    stream.seek(start)
                    remaining = length
                    while remaining:
                        chunk = stream.read(min(65536, remaining))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass  # A browser can stop metadata reads or seek before a transfer ends.

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', required=True, type=Path, help='Path to the collection folder containing the five levels')
    parser.add_argument('--folder', default=DEFAULT_FOLDER, help='URL mount folder; use an empty string for the server root')
    parser.add_argument('--port', type=int, default=3024)
    parser.add_argument('--host', default='127.0.0.1', help='Default: this computer only. 0.0.0.0 exposes the collection on your network.')
    parser.add_argument('--origin', action='append', default=[], help='Allowed web-app origin; may be repeated')
    args = parser.parse_args()
    if not args.root.is_dir():
        parser.error('--root must be an existing collection directory')
    origins = set(args.origin or [DEFAULT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'])
    server = ThreadingHTTPServer((args.host, args.port), make_handler(args.root, args.folder, origins, args.host))
    print(f'Kotoba audio server: http://localhost:{args.port}/', flush=True)
    print(f'Collection: {args.root.resolve()}\nKeep this terminal open. Press Ctrl+C to stop.', flush=True)
    if args.host == '0.0.0.0':
        print('Network mode: devices that can reach this port can request files. No authentication is provided.', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
