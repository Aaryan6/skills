#!/usr/bin/env node
// omni-flow: drive Google Flow (flow.google.com) with Playwright + a saved Google login.
//
//   node flow.js --login
//       one-time, headed: sign in to Google + open Flow; the login is saved in ../.profile
//
//   node flow.js --generate --kind video|image --prompt-file F --out DIR [options] [--go]
//       --project latest|new|<project URL>   (default latest)   --project-name NAME (for new)
//       --upload FILE ...        upload local images/videos first; they become assets named by their file name
//       --tag Name=asset ...     every @Name in the prompt becomes an inline chip of that project asset
//       video: --model "Omni 1.2 Flash" --mode Ingredients|Frames --start ASSET --end ASSET
//              --length 8 --aspect 9:16|16:9 --res 720p|360p --count 1..4
//       image: --model "Nano Banana 2.1"|"Nano Banana Pro"|"Nano Banana 2 Lite" --thinking Low|Medium|High
//              --aspect 9:16|3:4|1:1|4:3|16:9 --count 1..4 --size 1K|2K|4K (download size; 1K = original, 2K/4K upscaled)
//       --name clip              output file name (clip.mp4 / clip.png, clip-2 … for count > 1)
//       Without --go it is a dry run: everything is set and typed, DIR/ready.png + typed-prompt.txt + the credit cost,
//       nothing is sent. With --go it sends, waits for the result(s) and downloads them into DIR.
//
//   node flow.js --list
//       list the account's projects (title + URL)
//
//   node flow.js --explore [URL] --out DIR [--click SEL | --hover SEL | --type TEXT | --press KEY]... [--eval JS]
//       open Flow, run the steps (DIR/step-N.png after each), save DIR/page.png + page.json (every visible control).
//
// Uses the installed Google Chrome (channel "chrome") with the automation flags removed, because Google sign-in
// refuses Playwright's bundled Chromium. Only one run at a time: Chrome locks the profile folder.
const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const multi = n => args.map((a, i) => (a === n ? args[i + 1] : null)).filter(Boolean);
const LOGIN = flag('--login'), EXPLORE = flag('--explore'), GENERATE = flag('--generate'), LIST = flag('--list');
const HEADED = flag('--headed') || LOGIN;
const OUT = path.resolve(opt('--out', path.join(os.tmpdir(), 'omni-flow')));
const FLOW = 'https://flow.google.com/';
const VALUE_FLAGS = ['--out', '--click', '--type', '--hover', '--press', '--eval', '--prompt-file', '--tag', '--project',
  '--project-name', '--upload', '--kind', '--model', '--mode', '--start', '--end', '--length', '--aspect', '--res',
  '--count', '--thinking', '--name', '--timeout', '--size'];
const exploreUrl = args.find((a, i) => /^https?:/.test(a) && !VALUE_FLAGS.includes(args[i - 1])) || FLOW;
const PROFILE_DIR = path.join(__dirname, '..', '.profile');

function npmGlobalRoot() {
  try { return require('child_process').execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return null; }
}
function resolvePlaywright() {
  const roots = [process.env.APPDATA && path.join(process.env.APPDATA, 'npm/node_modules'), npmGlobalRoot()].filter(Boolean);
  const cands = ['playwright', 'playwright-core'];
  for (const r of roots) cands.push(path.join(r, 'playwright'), path.join(r, 'playwright-core'), path.join(r, '@playwright/mcp/node_modules/playwright-core'));
  for (const c of cands) { try { return require(c); } catch {} }
  throw new Error('playwright not found: npm i -g playwright-core');
}
const { chromium } = resolvePlaywright();

const launch = () => chromium.launchPersistentContext(PROFILE_DIR, {
  channel: 'chrome', headless: !HEADED, viewport: { width: 1440, height: 960 }, locale: 'en-US', acceptDownloads: true,
  ignoreDefaultArgs: ['--enable-automation'], args: ['--disable-blink-features=AutomationControlled'],
});

const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = m => console.error('[omni-flow] ' + m);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) }).catch(() => {});

// ---------- explore ----------
async function explore(page) {
  await page.goto(exploreUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  const steps = args.map((a, i) => (['--click', '--type', '--hover', '--press'].includes(a) ? [a, args[i + 1]] : null)).filter(Boolean);
  for (const [i, [kind, val]] of steps.entries()) {
    if (kind === '--click') await page.locator(val).first().click({ timeout: 15000 });
    else if (kind === '--hover') await page.locator(val).first().hover({ timeout: 15000 });
    else if (kind === '--press') await page.keyboard.press(val);
    else await page.keyboard.type(val, { delay: 60 });
    await page.waitForTimeout(2000);
    await shot(page, `step-${i + 1}.png`);
  }
  if (opt('--eval')) fs.writeFileSync(path.join(OUT, 'eval.json'), JSON.stringify(await page.evaluate(opt('--eval')), null, 2));
  const info = await page.evaluate(() => {
    const cssPath = el => {
      const parts = [];
      for (let e = el; e && e.nodeType === 1 && parts.length < 6; e = e.parentElement) {
        let s = e.tagName.toLowerCase();
        if (e.id) { parts.unshift(s + '#' + e.id); break; }
        const cls = [...e.classList].filter(c => !/^(sc-|css-)/.test(c)).slice(0, 2);
        if (cls.length) s += '.' + cls.join('.');
        parts.unshift(s);
      }
      return parts.join(' > ');
    };
    const els = [...document.querySelectorAll('button, a, input, textarea, select, [role=button], [role=menuitem], [role=tab], [role=option], [contenteditable=true]')];
    return {
      url: location.href, title: document.title,
      elements: els.filter(e => e.offsetParent !== null).map(e => ({
        tag: e.tagName.toLowerCase(), type: e.type || null, role: e.getAttribute('role'),
        text: (e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 80),
        aria: e.getAttribute('aria-label'), placeholder: e.getAttribute('placeholder'), href: e.getAttribute('href'), path: cssPath(e),
      })),
      text: document.body.innerText.slice(0, 4000),
    };
  });
  await shot(page, 'page.png');
  fs.writeFileSync(path.join(OUT, 'page.json'), JSON.stringify(info, null, 2));
  console.log(JSON.stringify({ url: info.url, title: info.title, elements: info.elements.length, out: OUT }));
}

// ---------- projects ----------
async function listProjects(page) {
  await page.goto(FLOW, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('a[aria-label="Open project"], button:has-text("New project")').first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(2000);
  if (/\/about/.test(page.url())) throw new Error('signed out: run --login');
  return page.evaluate(() => [...document.querySelectorAll('flow-project-card')].map(c => ({
    title: (c.querySelector('.project-title-text')?.textContent || '').trim(),
    url: new URL(c.querySelector('a[aria-label="Open project"]').getAttribute('href'), location.href).href,
  })));
}

async function openProject(page, which) {
  if (/^https?:/.test(which)) {
    await page.goto(which, { waitUntil: 'domcontentloaded', timeout: 60000 });
  } else if (which === 'new') {
    await listProjects(page);
    await page.locator('button:has-text("New project"), [role=button]:has-text("New project")').first().click();
    await page.waitForURL(/\/project\//, { timeout: 60000 });
    const name = opt('--project-name');
    if (name) {
      const title = page.locator('input.editable-text-input').first();
      await title.waitFor({ timeout: 30000 });
      await title.click(); await title.fill(name); await page.keyboard.press('Enter');
    }
  } else {
    const projects = await listProjects(page);
    if (!projects.length) throw new Error('no projects yet: use --project new');
    await page.goto(projects[0].url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  }
  await page.locator('div.ProseMirror').first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(3000);
  if (/\/about/.test(page.url())) throw new Error('signed out: run --login');
  return page.url();
}

// ---------- uploads ----------
async function upload(page, files) {
  for (const f of files) {
    const abs = path.resolve(f);
    if (!fs.existsSync(abs)) throw new Error('upload not found: ' + abs);
    await page.locator('[aria-label="Add media menu"]').click();
    await page.waitForTimeout(800);
    const chooser = page.waitForEvent('filechooser', { timeout: 15000 });
    await page.locator('[role=menuitem]').filter({ hasText: /Upload\s*$/ }).first().click();
    await (await chooser).setFiles(abs);
    log('uploading ' + path.basename(abs));
    await page.waitForTimeout(3000);
    // some uploads show a crop/confirm dialog; accept it if present
    const confirm = page.locator('mat-dialog-container button').filter({ hasText: /^\s*(Upload|Save|Done|Crop and save|Confirm)\s*$/ });
    if (await confirm.count()) { await shot(page, 'upload-dialog.png'); await confirm.last().click(); }
    await page.waitForTimeout(6000);
  }
}

// ---------- asset picker (used by @tags and frame slots) ----------
async function pickAsset(page, asset, { typedAt = false } = {}) {
  // option textContent is "<name><Type>" without a space ("heroCharacter", "studio-close.pngImage", or just the name)
  const optn = page.locator('button[role=option]')
    .filter({ hasText: new RegExp('^\\s*' + esc(asset) + '\\s*((Image|Video|Character|Voice|Avatar|Upload|Scene)s?)?\\s*$') }).first();
  const search = typedAt ? null : page.locator('input[placeholder="Search assets"]').last();
  const query = asset.replace(/\.[a-z0-9]+$/i, '');
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt === 0) {
      if (typedAt) await page.keyboard.type(query, { delay: 40 });
      else { await search.waitFor({ timeout: 10000 }); await search.fill(query); }
    } else if (search) { await search.fill(''); await search.fill(query); }
    await page.waitForTimeout(1500);
    if (await optn.count()) break;
    if (attempt < 5) { log(`waiting for asset "${asset}" to appear`); await page.waitForTimeout(5000); }
  }
  await optn.click({ timeout: 10000 });
  await page.waitForTimeout(600);
  const add = page.locator('button', { hasText: /^\s*Add to prompt\s*$/ }).last();
  if (await add.isVisible().catch(() => false)) await add.click({ timeout: 5000 });
  await page.waitForTimeout(1000);
}

// ---------- settings ----------
async function setSettings(page, o) {
  await page.locator('[aria-label="Settings trigger"]').click();
  await page.waitForTimeout(1000);
  // icon ligature + label have no space in textContent ("videocamVideo"), so match the end of the text only
  const radio = async txt => {
    const b = page.locator('button[role=radio]').filter({ hasText: new RegExp(`${esc(txt)}\\s*$`) }).first();
    await b.click({ timeout: 10000 }); await page.waitForTimeout(500);
  };
  const panelText = () => page.locator('div.settings-content').innerText().catch(() => '');
  await radio(o.kind === 'image' ? 'Image' : 'Video');
  if (o.kind === 'video') await radio(o.mode);
  // image aspect uses a dropdown: [aria-label="Aspect ratio: 9:16"] -> menu item
  const ar = page.locator('[aria-label^="Aspect ratio"]').first();
  if (o.kind === 'image' && await ar.count()) {
    if (!((await ar.getAttribute('aria-label')) || '').endsWith(o.aspect)) {
      await ar.click(); await page.waitForTimeout(600);
      await page.getByRole('menuitem').filter({ hasText: o.aspect }).first().click({ timeout: 10000 });
      await page.waitForTimeout(600);
    }
  } else await radio(o.aspect);
  const trig = page.locator('[aria-label="Select model family"]');
  if (!(await trig.innerText()).includes(o.model)) {
    await trig.click(); await page.waitForTimeout(800);
    // menu items read "🍌 Nano Banana 3" (+ deprecation tags), so match the model name inside the item text
    const item = page.getByRole('menuitem').filter({ hasText: new RegExp(`(^|\\s)${esc(o.model)}(\\s|$)`) });
    if (await item.count()) await item.first().click({ timeout: 10000 });
    else await page.getByText(o.model, { exact: true }).last().click({ timeout: 10000 });
    await page.waitForTimeout(800);
  }
  if (o.kind === 'video') {
    await radio(o.res);
    // the range input's value is not seconds (value 10 shows "13 Sec"), so step by the visible label
    const secs = async () => +(((await panelText()).match(/(\d+)\s*Sec/i) || [])[1] || NaN);
    const slider = page.locator('input[type=range][aria-label="Length"]');
    if (await slider.count()) {
      await slider.focus();
      for (let i = 0; i < 40; i++) {
        const v = await secs();
        if (v === o.length || Number.isNaN(v)) break;
        await page.keyboard.press(v < o.length ? 'ArrowRight' : 'ArrowLeft'); await page.waitForTimeout(200);
        if ((await secs()) === v) break; // end of the range
      }
    }
  } else if (o.thinking) {
    await radio(o.thinking);
  }
  await radio('x' + o.count);
  await page.waitForTimeout(800);
  const panel = await panelText();
  const credits = await page.locator('a.credit-cost-link').innerText().catch(() => '?');
  const model = (await trig.innerText().catch(() => '')).replace(/arrow_drop_down|🍌/g, '').trim();
  await shot(page, 'settings.png');
  await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  return { kind: o.kind, model, credits, length: o.kind === 'video' ? +((panel.match(/(\d+)\s*Sec/i) || [])[1]) : undefined };
}

// ---------- prompt ----------
async function clearPrompt(page) {
  // also clears frames and ingredients, so it runs before the frame slots are filled
  const clear = page.locator('[aria-label="Clear prompt"]');
  if (await clear.isVisible().catch(() => false)) { await clear.click(); await page.waitForTimeout(800); }
}

async function fillPrompt(page, text, tags) {
  const ed = page.locator('div.ProseMirror').first();
  await ed.click();
  const toEnd = async () => { await ed.focus(); await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End'); };
  // a synthetic paste keeps paragraphs and never presses Enter (which could send)
  const paste = t => page.evaluate(t => {
    const el = document.querySelector('div.ProseMirror'); const dt = new DataTransfer(); dt.setData('text/plain', t);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, t);
  const re = /@([A-Za-z0-9](?:[\w.-]*[A-Za-z0-9])?)/g;
  let last = 0, m;
  const parts = [];
  while ((m = re.exec(text))) {
    const asset = tags[m[1]] || tags[m[1].toLowerCase()];
    if (!asset) continue; // not a tag (e.g. an email or @handle): leave it as text
    parts.push(['text', text.slice(last, m.index)], ['tag', asset]); last = m.index + m[0].length;
  }
  parts.push(['text', text.slice(last)]);
  for (const [kind, val] of parts) {
    if (kind === 'text') { if (val) { await toEnd(); await paste(val); await page.waitForTimeout(300); } continue; }
    await toEnd();
    await page.keyboard.type('@'); await page.waitForTimeout(1200);
    await pickAsset(page, val, { typedAt: true });
  }
  return page.evaluate(() => document.querySelector('div.ProseMirror').innerText);
}

// ---------- results ----------
// Video tiles: unique img.thumbnail src (none while generating). Image tiles: img.image data-media-id.
const resultIds = (page, kind) => page.evaluate(kind => kind === 'image'
  ? [...document.querySelectorAll('flow-image-tile img.image')].map(i => i.dataset.mediaId || i.src).filter(Boolean)
  : [...document.querySelectorAll('flow-video-tile img.thumbnail')].map(i => i.src).filter(Boolean), kind);
const pendingText = (page, kind) => page.evaluate(kind => {
  const tiles = [...document.querySelectorAll(kind === 'image' ? 'flow-image-tile' : 'flow-video-tile')].slice(0, 6);
  return tiles.filter(t => !t.querySelector(kind === 'image' ? 'img.image' : 'img.thumbnail'))
    .map(t => t.innerText.replace(/\s+/g, ' ').trim()).join(' | ');
}, kind).catch(() => '');

async function download(page, kind, id, file, res) {
  const tile = kind === 'image'
    ? page.locator('flow-image-tile').filter({ has: page.locator(`img.image[data-media-id="${id}"]`) }).first()
    : page.locator('flow-video-tile').filter({ has: page.locator(`img.thumbnail[src="${id}"]`) }).first();
  try {
    await tile.scrollIntoViewIfNeeded(); await tile.hover(); await page.waitForTimeout(800);
    await tile.locator('div.hotbar-inner button.mat-mdc-menu-trigger').click({ timeout: 8000 });
    await page.waitForTimeout(800);
    const dlP = page.waitForEvent('download', { timeout: 90000 });
    await page.locator('[role=menuitem]', { hasText: /Download/ }).first().click();
    await page.waitForTimeout(1500);
    const sub = page.locator('[role=menuitem]').filter({ hasText: /\d{3,4}p|\dK|Original|GIF/ });
    if (await sub.count()) {
      await shot(page, 'download-menu.png');
      const want = sub.filter({ hasText: new RegExp(esc(res || '')) });
      await ((res && await want.count()) ? want.first() : sub.first()).click();
    }
    const dl = await dlP;
    const ext = path.extname(dl.suggestedFilename()) || (kind === 'image' ? '.png' : '.mp4');
    const dest = file + ext; await dl.saveAs(dest); return dest;
  } catch (e) {
    log('menu download failed (' + e.message.split('\n')[0] + '), trying the media URL');
    await page.keyboard.press('Escape').catch(() => {});
  }
  await tile.hover().catch(() => {}); await page.waitForTimeout(2500);
  const url = await tile.evaluate((t, kind) => {
    if (kind === 'image') { const i = t.querySelector('img.image'); return i && i.src.replace(/=s\d+(-rw)?$/, '=s0'); }
    const v = t.querySelector('video'); return v && (v.currentSrc || v.src);
  }, kind).catch(() => null);
  if (url && /^https?:/.test(url)) {
    const r = await page.request.get(url);
    if (r.ok()) { const dest = file + (kind === 'image' ? '.png' : '.mp4'); fs.writeFileSync(dest, await r.body()); return dest; }
  }
  return null;
}

// ---------- generate ----------
async function generate(page) {
  const kind = opt('--kind', 'video');
  const o = {
    kind, name: opt('--name', kind === 'image' ? 'image' : 'clip'), count: +opt('--count', '1'),
    model: opt('--model', kind === 'image' ? 'Nano Banana 2.1' : 'Omni 1.2 Flash'),
    aspect: opt('--aspect', '9:16'), mode: opt('--mode', opt('--start') || opt('--end') ? 'Frames' : 'Ingredients'),
    length: +opt('--length', '8'), res: opt('--res', '720p'), size: opt('--size', '1K'), thinking: opt('--thinking', kind === 'image' ? 'High' : null),
  };
  const tags = {};
  for (const t of multi('--tag')) { const [k, ...v] = t.split('='); tags[k] = v.join('='); tags[k.toLowerCase()] = v.join('='); }
  const prompt = fs.readFileSync(opt('--prompt-file'), 'utf8').trim();

  const project = await openProject(page, opt('--project', 'latest'));
  log('project ' + project);
  const uploads = multi('--upload');
  if (uploads.length) await upload(page, uploads);
  const settings = await setSettings(page, o);
  log(`settings: ${settings.model}${settings.length ? ', ' + settings.length + 's' : ''}, ${o.aspect}, x${o.count}` +
    `${kind === 'video' ? ', ' + o.res + ', ' + o.mode : ', thinking ' + o.thinking} -> ${settings.credits}`);
  await clearPrompt(page);
  if (kind === 'video' && o.mode === 'Frames') {
    for (const [i, a] of [opt('--start'), opt('--end')].entries()) {
      if (!a) continue;
      await page.locator('flow-ingredient-bar div.frame-trigger').nth(i).click();
      await page.waitForTimeout(1200);
      await pickAsset(page, a);
      await shot(page, `frame-${i ? 'end' : 'start'}.png`);
    }
  }
  const typed = await fillPrompt(page, prompt, tags);
  fs.writeFileSync(path.join(OUT, 'typed-prompt.txt'), typed);
  const chips = await page.locator('flow-ingredient-chip').count();
  const frames = await page.locator('flow-ingredient-bar div.frame-trigger button.empty-chip').count();
  await shot(page, 'ready.png');
  const before = new Set(await resultIds(page, kind));
  const summary = { project, settings, ingredients: chips, emptyFrameSlots: o.mode === 'Frames' ? frames : undefined, sent: false };
  if (o.mode === 'Frames' && kind === 'video' && frames > 2 - [opt('--start'), opt('--end')].filter(Boolean).length) throw new Error('a frame slot did not fill, see frame-*.png');
  if (!flag('--go')) { console.log(JSON.stringify({ ...summary, dryRun: true, out: OUT })); return; }

  await page.locator('[aria-label="Start generation"]').click();
  summary.sent = true; log('sent; waiting');
  const t0 = Date.now(), limit = +opt('--timeout', '900') * 1000;
  let fresh = [], n = 0;
  while (Date.now() - t0 < limit) {
    await sleep(kind === 'image' ? 5000 : 15000);
    fresh = (await resultIds(page, kind)).filter(s => !before.has(s));
    const pending = await pendingText(page, kind);
    log(`${Math.round((Date.now() - t0) / 1000)}s: ${fresh.length}/${o.count} ready${pending ? ' · ' + pending.slice(0, 100) : ''}`);
    if (fresh.length >= o.count && !pending) break;
    if (/fail|couldn.t|went wrong|violat|policy|unable|not allowed/i.test(pending)) {
      await shot(page, 'error.png');
      throw new Error('Flow reported a failed generation: ' + pending.slice(0, 200));
    }
    if (++n % 8 === 0) await shot(page, 'waiting.png');
  }
  if (!fresh.length) { await shot(page, 'timeout.png'); throw new Error('timed out waiting for the result'); }
  await page.waitForTimeout(3000);
  const files = [];
  for (const [i, id] of fresh.slice(0, o.count).entries()) {
    files.push(await download(page, kind, id, path.join(OUT, `${o.name}${o.count > 1 ? '-' + (i + 1) : ''}`), kind === 'image' ? o.size : o.res));
  }
  console.log(JSON.stringify({ ...summary, files, seconds: Math.round((Date.now() - t0) / 1000) }));
}

// ---------- main ----------
(async () => {
  if (!LOGIN && !EXPLORE && !GENERATE && !LIST) {
    console.error('usage: flow.js --login | --list | --generate --kind video|image --prompt-file F --out DIR [--go] | --explore [URL] --out DIR');
    process.exit(2);
  }
  if (GENERATE && !opt('--prompt-file')) { console.error('--generate needs --prompt-file'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const ctx = await launch();
  const page = ctx.pages()[0] || await ctx.newPage();
  try {
    if (LOGIN) {
      await page.goto(FLOW);
      console.error('In the opened window: click "Create with Google Flow", sign in to Google, and wait for your Flow projects page.'
        + ' This exits once Flow is open signed in, when you close the window, or after 10 min.');
      const deadline = Date.now() + 600000;
      while (Date.now() < deadline) {
        await sleep(3000);
        if (page.isClosed()) break;
        const ok = await page.evaluate(() => /flow\.google\.com$|labs\.google$/.test(location.host)
          && !/\/about/.test(location.pathname) && !/sign in/i.test(document.body.innerText.slice(0, 2000))).catch(() => false);
        if (ok) break;
      }
      await sleep(3000);
      console.error('Saved profile to ' + PROFILE_DIR);
    } else if (LIST) {
      console.log(JSON.stringify(await listProjects(page), null, 2));
    } else if (GENERATE) {
      await generate(page);
    } else {
      await explore(page);
    }
  } catch (e) {
    await shot(page, 'failure.png');
    throw e;
  } finally {
    await ctx.close().catch(() => {});
  }
})().catch(e => { console.error(e.message.split('\n').slice(0, 4).join('\n')); process.exit(1); });
