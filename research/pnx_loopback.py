import json, os, signal, socket, subprocess, tempfile, threading, time
from pathlib import Path
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
binary = Path(__file__).with_name('re').resolve()
hits = []
class Sink(BaseHTTPRequestHandler):
    def do_POST(self):
        hits.append(self.rfile.read(int(self.headers['Content-Length'])).decode())
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{}')
    def log_message(self, *args): pass
with HTTPServer(('127.0.0.1', 0), Sink) as sink, tempfile.TemporaryDirectory() as work:
    threading.Thread(target=sink.serve_forever, daemon=True).start()
    env = {'HOME': work, 'PATH': os.defpath, 'NO_PROXY':'*'}
    subprocess.run([binary,'init'],cwd=work,env=env,check=True,stdout=subprocess.DEVNULL)
    Path(work,'policy.json').write_text(json.dumps({'version':'crovia.pnx.policy.v1','allow':['example.invalid:443']}))
    for mode in ['baseline','enforce','allow','observe']:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        args=[binary,'proxy','--port',str(port),'--pnx','--pnx-run-id',mode,'--openai-upstream',f'http://127.0.0.1:{sink.server_port}']
        allowed = [f'127.0.0.1:{sink.server_port}'] if mode == 'allow' else ['example.invalid:443']
        Path(work, 'policy.json').write_text(json.dumps({'version':'crovia.pnx.policy.v1', 'allow':allowed}))
        if mode!='baseline': args+=['--pnx-policy','policy.json','--pnx-reach-mode','enforce' if mode=='allow' else mode]
        p=subprocess.Popen(args,cwd=work,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        try:
            for _ in range(100):
                if p.poll() is not None: raise RuntimeError(p.stderr.read())
                try:
                    socket.create_connection(('127.0.0.1',port),.1).close()
                    break
                except OSError: time.sleep(.05)
            before=len(hits)
            c=HTTPConnection('127.0.0.1',port,timeout=4)
            c.request('POST','/v1/chat/completions','{"model":"fixture","messages":[]}',{'Content-Type':'application/json'})
            response=c.getresponse()
            response.read()
            c.close()
        finally:
            if p.poll() is None: p.send_signal(signal.SIGINT)
            p.wait(timeout=5)
        print(mode,response.status,len(hits)-before,flush=True)
        expected = (403, 0) if mode == 'enforce' else (200, 1)
        observed = (response.status, len(hits) - before)
        if observed != expected:
            raise SystemExit(f'{mode}: expected {expected}, observed {observed}')
    sink.shutdown()
