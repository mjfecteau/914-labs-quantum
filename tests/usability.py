"""Public-tool browser regression checks; uses synthetic/public examples only."""
import json, os, pathlib, unittest, re
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlsplit
BASE=os.environ.get('QUANTUM_TEST_URL','http://127.0.0.1:9165').rstrip('/')
OUT=pathlib.Path(os.environ.get('QUANTUM_TEST_OUTPUT','../usability-results')).resolve()
class ToolUsability(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  OUT.mkdir(parents=True,exist_ok=True)
  cls.play=sync_playwright().start();cls.browser=cls.play.chromium.launch(headless=True)
 @classmethod
 def tearDownClass(cls):
  cls.browser.close();cls.play.stop()
 def run_flow(self,width):
  context=self.browser.new_context(viewport={'width':width,'height':844},accept_downloads=True)
  page=context.new_page();page.set_default_timeout(12000);writes=[];hosting_writes=[];errors=[]
  def observe_request(request):
   if request.method not in ('POST','PUT','PATCH','DELETE'):return
   url=urlsplit(request.url)
   if url.netloc==urlsplit(BASE).netloc and url.path.startswith('/cdn-cgi/challenge-platform/'):
    hosting_writes.append('hosting challenge')
   else:writes.append(request.url)
  page.on('request',observe_request)
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto(BASE+'/tools',wait_until='networkidle')
   expect(page.get_by_role('heading',name='Choose a tool. Try an example.',exact=True)).to_be_visible()
   expect(page.get_by_role('link',name='Developed by 914 Labs',exact=True)).to_be_visible()
   colors=page.locator('.public-header .nav-button').evaluate('(el)=>({text:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor})')
   def luminance(rgb):
    values=[int(n)/255 for n in re.findall(r'\d+',rgb)[:3]]
    linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values]
    return sum(v*w for v,w in zip(linear,[.2126,.7152,.0722]))
   a,b=sorted([luminance(colors['text']),luminance(colors['background'])])
   self.assertGreaterEqual((b+.05)/(a+.05),4.5,'Workspace button text needs readable contrast')

   check=page.get_by_role('button',name='Check address',exact=True)
   expect(check).to_be_disabled()
   page.get_by_role('button',name='Use an example',exact=True).click()
   check.click()
   expect(page.get_by_text('Address format and checksum valid',exact=True)).to_be_visible()
   expect(page.get_by_role('heading',name='Legacy address (P2PKH)',exact=True)).to_be_visible()
   field=page.get_by_role('textbox',name='Public Bitcoin address',exact=True)
   field.fill('not-an-address');check.click()
   expect(page.get_by_role('alert')).to_contain_text('not valid for Bitcoin mainnet')
   expect(page.get_by_role('button',name='Download observation',exact=True)).to_have_count(0)
   page.get_by_role('combobox',name='Bitcoin network',exact=True).select_option(label='Bitcoin testnet')
   expect(field).to_have_value('')
   page.get_by_role('button',name='Use an example',exact=True).click();field.press('Enter')
   expect(page.get_by_text('Address format and checksum valid',exact=True)).to_be_visible()
   with page.expect_download() as downloaded:page.get_by_role('button',name='Download observation',exact=True).click()
   target=OUT/('bitcoin-observation-'+str(width)+'.json');downloaded.value.save_as(target)
   report=json.loads(target.read_text());self.assertEqual(report['network'],'Bitcoin testnet');self.assertEqual(report['address'],'mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')
   page.get_by_role('button',name='Clear',exact=True).click();expect(check).to_be_disabled()
   sample=page.get_by_role('textbox',name='Sample message',exact=True);sample.fill('Synthetic Quantum usability check.')
   page.get_by_role('button',name='Run demonstration',exact=True).click()
   expect(page.get_by_text('Message recovered successfully',exact=True)).to_be_visible()
   expect(page.locator('.recovered-message')).to_have_text('Synthetic Quantum usability check.')
   page.get_by_role('button',name='Reset sample',exact=True).click()
   expect(sample).to_have_value('A message for the post-quantum world.')
   expect(page.get_by_text('Message recovered successfully',exact=True)).to_have_count(0)
   sample.fill('   ');expect(page.get_by_role('button',name='Run demonstration',exact=True)).to_be_disabled()
   sample.fill('A message for the post-quantum world.')
   page.screenshot(path=str(OUT/('tools-'+str(width)+'.png')),full_page=True)
   self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'),width,'Horizontal overflow on tool page')
   self.assertFalse(errors,errors);self.assertFalse(writes,'The public tools must not submit data or create records')
   (OUT/('network-scope-'+str(width)+'.json')).write_text(json.dumps({'app_write_requests':len(writes),'hosting_challenge_requests':len(hosting_writes),'browser_errors':len(errors)},indent=2))
  finally:context.close()
 def test_desktop_flow(self):self.run_flow(1280)
 def test_phone_flow(self):self.run_flow(390)
if __name__=='__main__':unittest.main(verbosity=2)
