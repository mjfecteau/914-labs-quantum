"""Actual local account/data Workers with a virtual passkey and public report."""
import json,os,pathlib,re,unittest
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
BASE=os.environ.get('QUANTUM_ACCOUNT_TEST_URL','http://localhost:9187');OUT=pathlib.Path(os.environ['QUANTUM_MEASUREMENT_BROWSER_OUT']);TOKEN='synthetic-quantum-owner-bootstrap-for-loopback-only'
if urlsplit(BASE).hostname not in {'localhost','127.0.0.1'}:raise RuntimeError('Virtual owner enrollment is local only')
class MeasurementWorkflow(unittest.TestCase):
 def test_report_and_private_import(self):
  OUT.mkdir(parents=True,exist_ok=True)
  with sync_playwright() as p:
   browser=p.chromium.launch(channel=os.environ.get('QUANTUM_BROWSER_CHANNEL','chrome'),headless=True);context=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));cdp=context.new_cdp_session(page);cdp.send('WebAuthn.enable');cdp.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True,'automaticPresenceSimulation':True}})
   try:
    page.goto(BASE+'/enroll#invite='+TOKEN);page.get_by_role('button',name='Create passkey and accept invitation',exact=True).click();expect(page.get_by_role('button',name='Save assessment to my workspace',exact=True)).to_be_visible()
    page.get_by_role('button',name='Save assessment to my workspace',exact=True).click();expect(page.locator('.desk [role=status]')).to_contain_text(re.compile('saved',re.I));expect(page.locator('.sidebar select')).to_contain_text('914labs.dev');expect(page.get_by_role('region',name='TLS measurement details')).to_contain_text('X25519MLKEM768')
    records=context.request.get(BASE+'/api/admin').json()['records'];assets=[r for r in records if r['kind']=='asset'];self.assertEqual(len(assets),4);self.assertTrue(all(r['payload']['retention'] is None and not r['payload']['verified'] for r in assets))
    page.get_by_role('button',name='Save assessment to my workspace',exact=True).click();expect(page.locator('.desk [role=status]')).to_contain_text('already saved');self.assertEqual(len(context.request.get(BASE+'/api/admin').json()['records']),len(records))
    with page.expect_download() as downloaded:page.get_by_role('button',name='Export report',exact=True).click()
    downloaded.value.save_as(OUT/'private-report-export.json');self.assertEqual(json.loads((OUT/'private-report-export.json').read_text())['project']['target'],'914labs.dev')
    page.locator('.sidebar nav button').nth(1).click();expect(page.get_by_text('Unknown',exact=True)).to_have_count(4);page.screenshot(path=str(OUT/'private-inventory.png'),full_page=True)
    page.goto(BASE+'/reports/914labs-dev.html');expect(page.get_by_role('heading',name='What remains unknown',exact=True)).to_be_visible();self.assertIn('Certificate authentication',page.locator('body').inner_text());self.assertNotIn('chatgpt',page.locator('body').inner_text().lower());page.screenshot(path=str(OUT/'report-desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844});self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'),390);page.screenshot(path=str(OUT/'report-phone.png'),full_page=True);self.assertFalse(errors,errors)
    (OUT/'results.json').write_text(json.dumps({'passed':True,'scope':'Real local Workers and D1 with virtual owner passkey; public report and private bundle import; not human usability acceptance','checks':['report and four assets saved','repeat import idempotent','assets await review','unknown lifetime preserved','private report export','public desktop and phone report','no page errors or provider branding','no horizontal phone page overflow']},indent=2))
   finally:context.close();browser.close()
if __name__=='__main__':unittest.main(verbosity=2)
