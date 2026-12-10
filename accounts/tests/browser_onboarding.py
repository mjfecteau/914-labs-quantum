"""Real local Worker/D1 and browser virtual passkeys; never enroll a production owner."""
import json,os,pathlib,re,unittest
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
BASE=os.environ.get('QUANTUM_ACCOUNT_TEST_URL','http://localhost:9187').rstrip('/')
if urlsplit(BASE).hostname not in {'localhost','127.0.0.1'}:raise RuntimeError('Virtual enrollment is restricted to loopback QA.')
OUT=pathlib.Path(os.environ.get('QUANTUM_ACCOUNT_TEST_OUTPUT','reports/browser-qa')).resolve()
TOKEN='synthetic-quantum-owner-bootstrap-for-loopback-only'
class Onboarding(unittest.TestCase):
 def test_owner_invites_member_and_private_workflow_survives_signin(self):
  OUT.mkdir(parents=True,exist_ok=True)
  with sync_playwright() as play:
   browser=play.chromium.launch(headless=True,channel=os.environ.get('QUANTUM_BROWSER_CHANNEL') or None)
   contexts=[];sessions=[];checks=[];errors=[]
   def client(width):
    context=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True);contexts.append(context);page=context.new_page();page.set_default_timeout(12000);page.on('pageerror',lambda e:errors.append(str(e)));cdp=context.new_cdp_session(page);sessions.append(cdp);cdp.send('WebAuthn.enable');cdp.send('WebAuthn.addVirtualAuthenticator',{'options':{'protocol':'ctap2','transport':'internal','hasResidentKey':True,'hasUserVerification':True,'isUserVerified':True,'automaticPresenceSimulation':True}});return context,page
   try:
    owner_context,owner=client(1280);owner.goto(BASE+'/enroll#invite='+TOKEN)
    expect(owner.get_by_role('heading',name='Set up your account.',exact=True)).to_be_visible();self.assertNotIn(TOKEN,owner.url)
    owner.get_by_role('button',name='Create passkey and accept invitation',exact=True).click();expect(owner.get_by_role('button',name='Manage invitations',exact=True)).to_be_visible();checks.append('owner virtual passkey accepted; invitation fragment cleared')
    expect(owner.locator('.sidebar-foot')).to_contain_text('Owner account');expect(owner.get_by_role('link',name='Developed by 914 Labs',exact=True)).to_be_visible()
    owner.get_by_role('button',name='Manage invitations',exact=True).click();expect(owner.get_by_role('heading',name='People & invitations',exact=True)).to_be_visible()
    email='browser-member-'+str(__import__('time').time_ns())+'@example.invalid';owner.get_by_label('Invitee email',exact=True).fill(email);owner.get_by_role('button',name='Create invitation',exact=True).click();expect(owner.locator('#inviteLink')).to_be_visible();link=owner.locator('#inviteLink').input_value();self.assertTrue(link.startswith(BASE+'/enroll#invite='));checks.append('owner created one-use private invitation')
    member_context,member=client(390);member.goto(link);member.get_by_role('button',name='Create passkey and accept invitation',exact=True).click();expect(member.locator('.sidebar-foot')).to_contain_text('Invited account');expect(member.get_by_role('button',name='Manage invitations',exact=True)).to_have_count(0)
    expect(member.locator('.sidebar select')).not_to_contain_text('Synthetic preserved legacy project');checks.append('member cannot see owner records or account administration')
    member.get_by_text('Create a target project',exact=True).click();member.get_by_label('Project name',exact=True).fill('Synthetic first-time account project');member.get_by_role('button',name='Create project',exact=True).click();expect(member.locator('.sidebar select')).to_contain_text('Synthetic first-time account project');checks.append('phone user created own project')
    member.locator('.sidebar nav button').nth(1).click();member.get_by_label('Asset name',exact=True).fill('Synthetic TLS key');member.get_by_label('Algorithm / version',exact=True).fill('RSA-2048');member.get_by_role('button',name='Save asset',exact=True).click();expect(member.get_by_text('Synthetic TLS key',exact=True)).to_be_visible();checks.append('member recorded own cryptographic asset')
    member.locator('.sidebar nav button').nth(2).click();expect(member.get_by_role('heading',name='Readiness review',exact=True)).to_be_visible()
    member.get_by_role('button',name='Evaluate and save',exact=True).click();expect(member.locator('.desk [role="status"]')).to_contain_text('Assessment saved.')
    with member.expect_download() as downloaded:member.get_by_role('button',name='Export report',exact=True).click()
    destination=OUT/'synthetic-member-report.json';downloaded.value.save_as(destination);report=json.loads(destination.read_text());self.assertEqual(report['project']['name'],'Synthetic first-time account project');self.assertFalse(any(r['payload'].get('name')=='Synthetic preserved legacy project' for r in report['records']));checks.append('member saved assessment and downloaded only own report')
    self.assertLessEqual(member.evaluate('document.documentElement.scrollWidth'),390);member.screenshot(path=str(OUT/'phone-private-workspace.png'),full_page=True);checks.append('390px private workspace has no horizontal page overflow')
    member.locator('.account-toolbar').get_by_role('button',name='Sign out',exact=True).click();expect(member.get_by_role('button',name='Sign in with passkey',exact=True)).to_be_visible();self.assertEqual(member_context.request.get(BASE+'/api/admin').status,401)
    member.get_by_role('button',name='Sign in with passkey',exact=True).click();expect(member.locator('.sidebar select')).to_contain_text('Synthetic first-time account project');checks.append('logout denies data; passkey login restores own records')
    owner.get_by_role('button',name='Refresh list',exact=True).click();row=owner.locator('tbody tr').filter(has_text=email);expect(row).to_contain_text('active');owner.on('dialog',lambda dialog:dialog.accept());row.get_by_role('button',name='Revoke account',exact=True).click();expect(row).to_contain_text('revoked');self.assertEqual(member_context.request.get(BASE+'/api/admin').status,401);checks.append('owner revocation invalidates member session')
    owner.screenshot(path=str(OUT/'owner-invitations.png'),full_page=True)
    self.assertFalse(errors,errors);checks.append('no browser page errors')
    (OUT/'onboarding-results.json').write_text(json.dumps({'passed_checks':checks,'scope':'virtual authenticators and synthetic local accounts; not physical passkeys or first-time human participants'},indent=2))
   except Exception:
    (OUT/'failure-diagnostic.json').write_text(json.dumps({'page_errors':errors,'owner_body':owner.locator('body').inner_text()[:1000]},indent=2))
    owner.screenshot(path=str(OUT/'failure.png'),full_page=True)
    raise
   finally:
    for context in contexts:context.close()
    browser.close()
if __name__=='__main__':unittest.main(verbosity=2)
