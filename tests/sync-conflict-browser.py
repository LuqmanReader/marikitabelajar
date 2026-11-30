"""Browser check for the sync-conflict choice, using a fake Supabase client.
Run from the repository root: python3 tests/sync-conflict-browser.py (needs playwright + Chrome)."""
import json, pathlib
from playwright.sync_api import sync_playwright
auth = pathlib.Path('auth.js').read_text()
FAKE = """
window.RH_SUPABASE_URL='https://x.supabase.co';window.RH_SUPABASE_PUBLISHABLE_KEY='k';
window.cloud={note:'cloud'};
window.supabase={createClient(){const q={select(){return q},eq(){return q},
 async maybeSingle(){return {data:q.t==='student_profiles'?{user_id:'u'}:{payload:{data:{...window.cloud}}}}},
 async upsert(r){window.cloud={...r.payload.data};sessionStorage.setItem('fakeUpload',JSON.stringify(window.cloud));return {}}};
 return {auth:{async getUser(){return {data:{user:{id:'u'}}}}},from(t){q.t=t;return q}}}};
"""
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for choice, label in (('device', 'Keep this device'), ('cloud', 'Use cloud copy')):
        page = browser.new_page(accept_downloads=True)
        page.route('**/*', lambda r: r.fulfill(content_type='text/html', body='<!doctype html><body></body>'))
        page.goto('https://test.local/hub.html')
        page.evaluate("""()=>{if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.note='device';
          localStorage.rh_beta_storage_owner_v3='u';localStorage.rh_beta_unsynced_v3='u';localStorage.rh_beta_cloud_baseline_v3='old';}}""")
        page.add_script_tag(content=FAKE); page.add_script_tag(content=auth)
        assert page.evaluate('PersonalHubAuth.ready()')
        assert page.evaluate('PersonalHubAuth.sync(true)') is False, 'sync must pause during conflict'
        page.on('dialog', lambda d: d.accept())
        with page.expect_download() as download:
            page.get_by_role('button', name=label).click()
        data = json.loads(pathlib.Path(download.value.path()).read_text())
        assert data['device']['note'] == 'device' and data['cloud']['note'] == 'cloud'
        page.wait_for_timeout(800)
        assert page.evaluate('localStorage.note') == choice
        assert page.evaluate('localStorage.rh_beta_unsynced_v3') is None
        assert page.locator('#rhConflict').count() == 0
        if choice == 'device':
            assert json.loads(page.evaluate("sessionStorage.fakeUpload"))['note'] == 'device'
        else:
            assert page.evaluate("sessionStorage.fakeUpload") is None
        print('PASS', label)
        page.close()
    browser.close()
