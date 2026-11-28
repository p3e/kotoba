import importlib.util
import pathlib
import tempfile
import threading
import unittest
import urllib.request
import urllib.error
from http.server import ThreadingHTTPServer
from urllib.parse import quote

spec=importlib.util.spec_from_file_location('serve_library',pathlib.Path(__file__).resolve().parents[1]/'public/serve-library.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory();cls.root=pathlib.Path(cls.temp.name)
        cls.body=b'ID3'+bytes(range(256))*16
        (cls.root/'Test #1.mp3').write_bytes(cls.body)
        (cls.root/'private.txt').write_text('Do not serve')
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),module.make_handler(cls.root,'Pimsleur Japanese 1-5',{'https://p3e.github.io'},'127.0.0.1'))
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()
        cls.base=f'http://127.0.0.1:{cls.server.server_port}'
        cls.path='/'+quote('Pimsleur Japanese 1-5/Test #1.mp3')
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown();cls.server.server_close();cls.thread.join();cls.temp.cleanup()
    def get(self,path=None,headers=None,method='GET'):
        try:r=urllib.request.urlopen(urllib.request.Request(self.base+(path or self.path),headers=headers or {},method=method))
        except urllib.error.HTTPError as e:r=e
        with r:return r.status,r.headers,r.read()
    def test_ranges(self):
        code,h,b=self.get(headers={'Range':'bytes=5-15','Origin':'https://p3e.github.io'})
        self.assertEqual(code,206);self.assertEqual(b,self.body[5:16]);self.assertEqual(h['Access-Control-Allow-Origin'],'https://p3e.github.io')
        self.assertEqual(self.get(headers={'Range':'bytes=-10'})[2],self.body[-10:])
        self.assertEqual(self.get(headers={'Range':'bytes=999999-'})[0],416)
        self.assertEqual(self.get(headers={'Range':'bytes=-0'})[0],416)
    def test_head_and_options(self):
        code,h,b=self.get(method='HEAD');self.assertEqual(code,200);self.assertEqual(int(h['Content-Length']),len(self.body));self.assertEqual(b,b'')
        code,h,b=self.get(method='OPTIONS',headers={'Origin':'https://p3e.github.io','Access-Control-Request-Private-Network':'true'})
        self.assertEqual(code,204);self.assertEqual(h['Access-Control-Allow-Private-Network'],'true')
    def test_restricted_files_and_origins(self):
        self.assertEqual(self.get('/Pimsleur%20Japanese%201-5/private.txt')[0],404)
        self.assertEqual(self.get('/Pimsleur%20Japanese%201-5/../../etc/passwd')[0],404)
        self.assertEqual(self.get('/Pimsleur%20Japanese%201-5/')[0],404)
        self.assertEqual(self.get(headers={'Origin':'https://unrelated.example'})[0],403)
        self.assertEqual(self.get(headers={'Host':'rebind.example'})[0],403)
        self.assertEqual(self.get()[2],self.body)
if __name__=='__main__':unittest.main()
