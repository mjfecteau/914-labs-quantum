import importlib.util,json,socket,subprocess,tempfile,time,unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('tls_assessment',ROOT/'tls_assessment.py');tls=importlib.util.module_from_spec(spec);spec.loader.exec_module(tls)
OPENSSL=__import__('shutil').which('openssl')
class ParsingTests(unittest.TestCase):
 def test_requested_hybrid_group_is_not_proof_of_negotiation(self):
  r=tls.parse_brief('Protocol version: TLSv1.3\nCiphersuite: TLS_AES_256_GCM_SHA384\nVerification: OK\n',1);self.assertEqual(r['status'],'inconclusive')
  self.assertNotEqual(tls.parse_brief('tlsv1 alert protocol version',1)['status'],'observed')
 def test_private_or_mixed_dns_targets_are_refused(self):
  for name in ['http://example.com','https://user:secret@example.com','https://example.com:8443','https://example.com/private','https://127.0.0.1','localhost']:
   with self.assertRaises(ValueError):tls.host_name(name)
  with patch.object(tls.socket,'getaddrinfo',return_value=[(2,1,6,'',('1.1.1.1',443)),(2,1,6,'',('127.0.0.1',443))]):
   with self.assertRaises(ValueError):tls.addresses('example.com')
 def test_partial_certificate_verification_cannot_count_as_success(self):
  r=tls.parse_brief('Protocol version: TLSv1.3\nVerification error: hostname mismatch\n',0);self.assertFalse(r['certificate_verified']);self.assertEqual(r['status'],'inconclusive')

@unittest.skipUnless(OPENSSL,'OpenSSL is required for the real local TLS check')
class VerifiedTransportTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.temp=tempfile.TemporaryDirectory();cls.root=Path(cls.temp.name);cls.cert=cls.root/'certificate.pem';cls.key=cls.root/'key.pem'
  subprocess.run([OPENSSL,'req','-x509','-newkey','rsa:2048','-nodes','-keyout',str(cls.key),'-out',str(cls.cert),'-days','1','-subj','/CN=fixture.example','-addext','subjectAltName=DNS:fixture.example'],check=True,capture_output=True,timeout=15);cls.key.chmod(0o600)
  with socket.socket() as s:s.bind(('127.0.0.1',0));cls.port=s.getsockname()[1]
  cls.server=subprocess.Popen([OPENSSL,'s_server','-accept',str(cls.port),'-cert',str(cls.cert),'-key',str(cls.key),'-quiet'],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  for _ in range(50):
   try:
    with socket.create_connection(('127.0.0.1',cls.port),timeout=.1):break
   except OSError:time.sleep(.05)
 @classmethod
 def tearDownClass(cls):cls.server.terminate();cls.server.wait(timeout=5);cls.temp.cleanup()
 def test_real_handshake_requires_both_a_trusted_chain_and_matching_hostname(self):
  good=tls.handshake(OPENSSL,'fixture.example','127.0.0.1','tls1_3',ca_file=self.cert,port=self.port);self.assertEqual(good['status'],'observed');self.assertTrue(good['certificate_verified'])
  wrong=tls.handshake(OPENSSL,'wrong.example','127.0.0.1','tls1_3',ca_file=self.cert,port=self.port);self.assertNotEqual(wrong['status'],'observed');self.assertFalse(wrong['certificate_verified'])
  untrusted=tls.handshake(OPENSSL,'fixture.example','127.0.0.1','tls1_3',port=self.port);self.assertNotEqual(untrusted['status'],'observed');self.assertFalse(untrusted['certificate_verified'])
if __name__=='__main__':unittest.main(verbosity=2)
