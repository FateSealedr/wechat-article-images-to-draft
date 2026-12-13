// Inspired by sakuraoxo's MIT-licensed WeChat publisher; see ../LICENSE.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { marked } from 'marked';
import { imageSize } from 'image-size';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STYLES = ['black-gold', 'jade-landscape', 'violet-flow', 'pearl-satin', 'ink-editorial'];
const PALETTES = {
  'black-gold':['#FFFDF8','#292724','#8B682F','#F5EFE3'],
  'jade-landscape':['#F9FCFA','#24383C','#27646B','#EAF2EE'],
  'violet-flow':['#FCFAFE','#352C3E','#715587','#F0EAF5'],
  'pearl-satin':['#FFFFFF','#30363C','#5B6E7A','#F2F4F5'],
  'ink-editorial':['#FFFCF6','#332C25','#875D3D','#F2EBDD']
};
const hash = value => createHash('sha256').update(value).digest('hex');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function save(file, value) {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}
const assert = (value, message) => { if (!value) throw new Error(message); };
const plain = text => (text.match(/[A-Za-z0-9_]+|[^\s]/gu) || []).join('\u001f');
const doc = html => load(html, {}, false);
const textKey = html => plain(doc(html).root().text());
const links = html => doc(html)('a[href]').toArray().map(el => el.attribs.href);
const hosted = src => { try { return ['mmbiz.qpic.cn', 'mmbiz.qlogo.cn'].includes(new URL(src).hostname); } catch { return false; } };
function imageKey(src) {
  const url = new URL(src);
  return hosted(src) ? `${url.hostname}${url.pathname.replace(/\/(0|640)$/, '')}` : src;
}
function fragment(raw) {
  const match = raw.match(/<!--\s*ARTICLE HTML START\s*-->([\s\S]*?)<!--\s*ARTICLE HTML END\s*-->/i);
  if (match) return match[1].trim();
  assert(!/<(?:html|head|body)\b/i.test(raw), 'Full HTML needs ARTICLE HTML START/END markers');
  return raw.trim();
}
function readArticle(file) {
  const raw = fs.readFileSync(file, 'utf8');
  if (/\.md$/i.test(file)) return marked.parse(raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''), { async: false });
  return fragment(raw);
}
function markdownTheme(html, styleId) {
  const $ = doc(html);
  const [background,color,accent,panel] = PALETTES[styleId];
  const styles = { p:'margin:0 0 18px;font-size:16px;line-height:1.95;',h1:'font-size:27px;line-height:1.45;margin:0 0 26px;',h2:`font-size:21px;line-height:1.55;margin:30px 0 18px;border-left:3px solid ${accent};padding-left:12px;`,h3:'font-size:18px;margin:24px 0 16px;',a:`color:${accent};word-break:break-word;`,img:'display:block;width:100%;max-width:100%;height:auto;margin:18px 0;',blockquote:`margin:20px 0;padding:16px;background:${panel};`,table:'width:100%;border-collapse:collapse;',td:'border:1px solid #ddd;padding:8px;',th:'border:1px solid #ddd;padding:8px;' };
  for (const [tag, style] of Object.entries(styles)) $(tag).attr('style', style);
  return `<section style="padding:22px 20px;background:${background};color:${color};font-size:16px;line-height:1.95;word-break:break-word;">${$.html()}</section>`;
}
function mime(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'image/jpeg';
  if (/^GIF8[79]a/.test(buffer.subarray(0,6).toString())) return 'image/gif';
  throw new Error('Image bytes are not PNG/JPEG/GIF');
}
async function imageBytes(src, base, fetcher) {
  let buffer;
  if (src.startsWith('data:image/')) {
    const match = src.match(/^data:image\/[a-z+]+;base64,([\s\S]+)$/i);
    assert(match, 'Image data URI must contain base64');
    buffer = Buffer.from(match[1], 'base64');
  } else if (/^https?:\/\//i.test(src)) {
    const response = await fetcher(src, { signal: AbortSignal.timeout(60000) });
    assert(response.ok, `Image download failed (HTTP ${response.status})`);
    buffer = Buffer.from(await response.arrayBuffer());
  } else {
    const file = src.startsWith('file:') ? fileURLToPath(src) : path.resolve(base, src);
    buffer = fs.readFileSync(file);
  }
  return { buffer, mime: mime(buffer), hash: hash(buffer) };
}

export async function prepare(input, planFile, options = {}, fetcher = fetch) {
  input = path.resolve(input); planFile = path.resolve(planFile);
  const base = path.dirname(planFile), out = path.dirname(input), plan = readJson(planFile);
  assert(STYLES.includes(plan.style_id), 'Choose one of the five style_id values');
  assert(plan.source_file && plan.cover?.file && Array.isArray(plan.body), 'Plan needs source_file, cover.file, and a body array');
  const source = readArticle(path.resolve(base, plan.source_file));
  const html = /\.md$/i.test(input) ? markdownTheme(readArticle(input), plan.style_id) : readArticle(input);
  const $ = doc(html);
  assert(textKey(source) === textKey(html), 'Visible article text differs from source');
  assert(JSON.stringify(links(source)) === JSON.stringify(links(html)), 'Article links differ from source');
  assert(!$('script,style,link,iframe,form,input,button,select,textarea,object,embed,video,audio,foreignObject').length, 'Unsupported tag in article body');
  $('*').each((_i, el) => {
    const attrs = el.attribs || {};
    assert(!Object.keys(attrs).some(key => /^(?:class|id|on.*)$/i.test(key)), 'class/id/event attribute in article body');
    assert(!/(?:position|float|transform|animation|z-index)\s*:|(?:\d)(?:vw|vh|rem)\b|margin[^:]*:\s*-/.test(attrs.style || ''), 'Risky CSS in article body');
    if (attrs.href) assert(!/^\s*(?:javascript|data):/i.test(attrs.href), 'Unsafe article link');
  });
  const all = $('*').toArray(), imgs = $('img').toArray();
  const selector = 'h2,h3,h4,h5,h6';
  const original = doc(source)(selector).toArray(), headings = $(selector).toArray();
  assert(original.length === plan.body.length, 'Plan requires exactly one image per subheading in the source');
  assert(headings.length === original.length, 'Article subheadings differ from source');
  const generated = new Set(), bySrc = new Map();
  for (const [i, item] of plan.body.entries()) {
    const heading = headings[i], text = plain($(heading).text());
    assert(heading.name === original[i].name && text === plain($(original[i]).text()), 'Article subheading differs from source');
    assert(item.file && item.anchor?.tag === heading.name && text && plain(item.anchor.text || '') === text, 'Anchor must match the corresponding subheading in source order');
    const file = path.resolve(base, item.file);
    assert(!generated.has(file), 'Body image files must be distinct'); generated.add(file);
    const matches = imgs.filter(el => el.attribs.src && !/^(?:https?:|data:)/i.test(el.attribs.src) && path.resolve(out, el.attribs.src) === file);
    assert(matches.length === 1, `Planned body image must occur once: ${item.id || item.file}`);
    const imageIndex = all.indexOf(matches[0]);
    assert(imageIndex > all.indexOf(heading) && (i+1 === headings.length || imageIndex < all.indexOf(headings[i+1])), `Image outside its anchored section: ${item.file}`);
    bySrc.set(matches[0].attribs.src, {file:item.file,heading:item.anchor.text});
  }
  const assets = new Map();
  for (const el of imgs) {
    const src = el.attribs.src; assert(src, 'Image missing src');
    assert(/width\s*:\s*100%/.test(el.attribs.style || '') && /height\s*:\s*auto/.test(el.attribs.style || ''), 'Image needs responsive width and height');
    if (!hosted(src) && !assets.has(src)) {
      const asset = await imageBytes(src, out, fetcher);
      assert(asset.buffer.length < 1024 * 1024, 'Body image must be below 1 MiB'); assets.set(src, asset);
    }
  }
  const cover = await imageBytes(plan.cover.file, base, fetcher);
  assert(cover.buffer.length < 10 * 1024 * 1024, 'Cover must be below 10 MiB');
  assert(!generated.has(path.resolve(base, plan.cover.file)), 'Cover and body images must be separate files');
  const {width,height} = imageSize(cover.buffer);
  assert(width > 0 && width === height, 'Cover must have a 1:1 aspect ratio');
  const generatedHashes = new Set();
  for (const src of bySrc.keys()) {
    const asset = assets.get(src);
    assert(!generatedHashes.has(asset.hash) && asset.hash !== cover.hash, 'Generated body images and cover must have different image contents');
    generatedHashes.add(asset.hash);
  }
  const location = (src, baseDir) => /^(?:https?:|data:)/i.test(src) ? src : path.resolve(baseDir, src);
  const originals = doc(source)('img').toArray().map(el => location(el.attribs.src, path.dirname(path.resolve(base, plan.source_file))));
  const retained = imgs.filter(el => !generated.has(path.resolve(out, el.attribs.src))).map(el => location(el.attribs.src, out));
  assert(JSON.stringify(originals) === JSON.stringify(retained), 'Original article images or their order changed');
  const digest = options.digest ?? plan.digest ?? '';
  const meta = { title:options.title ?? plan.title,author:options.author ?? plan.author ?? '封学长',digest:digest || [...doc(source)('p').first().text().trim()].slice(0,120).join(''),content_source_url:options.sourceUrl ?? plan.content_source_url ?? '',need_open_comment:options.noComment ? 0 : 1 };
  assert(typeof meta.title === 'string' && meta.title.trim() && [...meta.title].length <= 64, 'Title required; maximum 64 characters (no silent truncation)');
  assert([...meta.digest].length <= 120, 'Digest exceeds 120 characters');
  const fingerprint = hash(JSON.stringify({ html, meta, cover:cover.hash, assets:[...assets].map(([src,a]) => [src,a.hash]) }));
  const report = { passed:true,sourceTextMatches:true,sourceLinksMatch:true,style:plan.style_id,coverImages:1,subheadingCount:original.length,plannedBodyImages:plan.body.length,totalBodyImages:imgs.length,bodyImageOrderMatches:true,fingerprint };
  save(path.join(out, 'validation.json'), report);
  return { out, html, assets, cover, coverFile:plan.cover.file, bySrc, meta, fingerprint, report };
}

function environment(envFile) {
  const values = {};
  const file = envFile ? path.resolve(envFile) : [path.join(process.cwd(), '.env'), path.join(SKILL, '.env')].find(fs.existsSync);
  if (file) for (const line of fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(/^\s*(WECHAT_APP_ID|WECHAT_APP_SECRET)\s*=\s*(.*?)\s*$/);
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return { ...values, ...Object.fromEntries(Object.entries(process.env).filter(([,v]) => v)) };
}
async function api(route, token, payload, fetcher, method = 'POST') {
  let response, data;
  try {
    response = await fetcher(`https://api.weixin.qq.com/cgi-bin/${route}${route.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`, {
      method, headers:payload instanceof FormData ? undefined : {'Content-Type':'application/json'},
      body:method === 'GET' ? undefined : payload instanceof FormData ? payload : JSON.stringify(payload), signal:AbortSignal.timeout(60000)
    });
    data = await response.json();
  } catch { throw new Error(`WeChat ${route.split('?')[0]} request outcome unknown; do not blindly retry creation`); }
  if (data.errcode) {
    const error = new Error(`WeChat ${route.split('?')[0]} errcode=${data.errcode}`);
    error.wechatCode = data.errcode; throw error;
  }
  assert(response.ok, `WeChat HTTP ${response.status}`);
  return data;
}
async function upload(asset, kind, token, fetcher) {
  const form = new FormData();
  form.append('media', new Blob([asset.buffer], {type:asset.mime}), `image.${asset.mime === 'image/jpeg' ? 'jpg' : asset.mime.split('/')[1]}`);
  const data = await api(kind === 'material' ? 'material/add_material?type=image' : 'media/uploadimg', token, form, fetcher);
  const value = kind === 'material' ? data.media_id : data.url;
  assert(value && (kind === 'material' || hosted(value)), `WeChat ${kind} response missing valid result`);
  return kind === 'material' ? {media_id:value,url:hosted(data.url) ? data.url : null} : value;
}

export function verifyDraft(article, request) {
  const images = html => doc(html)('img').toArray().map(el => imageKey(el.attribs.src));
  const checks = {
    titleMatches:article?.title === request.title,coverMatches:article?.thumb_media_id === request.thumb_media_id,
    authorMatches:(article?.author || '') === request.author,digestMatches:(article?.digest || '') === request.digest,
    textMatches:textKey(article?.content || '') === textKey(request.content),
    linksMatch:JSON.stringify(links(article?.content || '')) === JSON.stringify(links(request.content)),
    imagesMatch:JSON.stringify(images(article?.content || '')) === JSON.stringify(images(request.content))
  };
  return { ...checks, officialDraftReadback:Object.values(checks).every(Boolean) };
}

export async function publish(options, fetcher = fetch) {
  const out = path.dirname(path.resolve(options.input));
  let prepared;
  try { prepared = await prepare(options.input, options.plan, options, fetcher); }
  catch (error) { save(path.join(out, 'validation.json'), {passed:false,error:error.message}); throw error; }
  if (options.dryRun) return prepared.report;
  const env = environment(options.envFile);
  assert(env.WECHAT_APP_ID && env.WECHAT_APP_SECRET, '微信配置可跳过。请在本机 .env 填写微信 AppID（WECHAT_APP_ID）和开发密钥（WECHAT_APP_SECRET），或使用 --dry-run 仅预览。请勿在聊天中发送密钥。');
  const accountHash = hash(env.WECHAT_APP_ID), resultFile = path.join(out, 'draft-result.json'), stateFile = path.join(out, 'upload-state.json'), submissionFile = path.join(out, 'submission-state.json');
  const existing = fs.existsSync(resultFile) ? readJson(resultFile) : null;
  if (existing) assert(existing.fingerprint === prepared.fingerprint && existing.accountHash === accountHash, 'Existing draft belongs to different content/account; no new draft created');
  const pending = fs.existsSync(submissionFile) ? readJson(submissionFile) : null;
  assert(existing || !pending || pending.status !== 'pending', 'Previous draft/add outcome unknown; inspect backend before retrying');
  let token;
  try {
    const url = new URL('https://api.weixin.qq.com/cgi-bin/token');
    url.search = new URLSearchParams({grant_type:'client_credential',appid:env.WECHAT_APP_ID,secret:env.WECHAT_APP_SECRET});
    const response = await fetcher(url, {signal:AbortSignal.timeout(60000)}), data = await response.json();
    assert(response.ok && !data.errcode && data.access_token, `WeChat token failed${data.errcode ? ` errcode=${data.errcode}` : ''}`); token = data.access_token;
  } catch (error) { throw new Error(error.message.startsWith('WeChat token failed') ? error.message : 'WeChat token request failed'); }
  let request;
  if (existing) {
    request = readJson(path.join(out, 'draft-request.json')).articles[0];
  } else {
    const state = fs.existsSync(stateFile) ? readJson(stateFile) : {accountHash,materials:{},bodyUrls:{}};
    assert(state.accountHash === accountHash, 'Upload cache belongs to another account; use a separate article directory');
    const material = async asset => {
      if (!state.materials[asset.hash]) {
        state.materials[asset.hash] = await upload(asset, 'material', token, fetcher); save(stateFile, state);
      }
      const cached = state.materials[asset.hash];
      return typeof cached === 'string' ? {media_id:cached,url:null} : cached;
    };
    const thumb = await material(prepared.cover), $ = doc(prepared.html);
    const imageLinks = {cover:{file:prepared.coverFile,...thumb},body:[]};
    for (const asset of prepared.assets.values()) await material(asset);
    for (const asset of prepared.assets.values()) {
      if (!state.bodyUrls[asset.hash]) {
        state.bodyUrls[asset.hash] = await upload(asset, 'body', token, fetcher); save(stateFile, state);
      }
    }
    const usedUrls = new Set();
    $('img').each((_i, el) => {
      const src = el.attribs.src, asset = prepared.assets.get(src);
      const url = asset ? state.bodyUrls[asset.hash] : src;
      assert(hosted(url), 'Expected a WeChat image URL before draft submission');
      const planned = prepared.bySrc.get(src);
      if (planned) {
        assert(!usedUrls.has(imageKey(url)), 'Duplicate WeChat URL for distinct planned images');
        usedUrls.add(imageKey(url));
      }
      imageLinks.body.push({...planned,url});
      $(el).attr('src',url);
    });
    save(path.join(out, 'image-links.json'), imageLinks);
    request = {article_type:'news',...prepared.meta,content:$.html(),thumb_media_id:thumb.media_id,only_fans_can_comment:0};
    fs.writeFileSync(path.join(out, 'article.wechat.html'), `<!-- ARTICLE HTML START -->\n${request.content}\n<!-- ARTICLE HTML END -->`, 'utf8');
    save(path.join(out, 'draft-request.json'), {articles:[request]});
    save(submissionFile, {status:'pending',fingerprint:prepared.fingerprint,accountHash});
    let added;
    try { added = await api('draft/add', token, {articles:[request]}, fetcher); }
    catch (error) {
      if (error.wechatCode) save(submissionFile, {status:'not_created',errcode:error.wechatCode});
      throw error;
    }
    assert(added.media_id, 'draft/add response missing media_id; inspect backend before retrying');
    save(resultFile, {media_id:added.media_id,fingerprint:prepared.fingerprint,accountHash});
    save(submissionFile, {status:'created',media_id:added.media_id});
  }
  const result = readJson(resultFile), verificationFile = path.join(out, 'draft-verification.json');
  try {
    const remote = await api('draft/get', token, {media_id:result.media_id}, fetcher);
    const report = {media_id:result.media_id,...verifyDraft(remote.news_item?.[0], request)};
    save(verificationFile, report);
    assert(report.officialDraftReadback, `Draft ${result.media_id} created, but readback differs; no duplicate created`);
    return {...prepared.report,...report};
  } catch (error) {
    if (!fs.existsSync(verificationFile) || readJson(verificationFile).officialDraftReadback) save(verificationFile, {media_id:result.media_id,officialDraftReadback:false,error:'Readback failed; retry verification using same article directory'});
    throw error;
  }
}

function args(argv) {
  const options = {};
  const flags = {'--plan':'plan','--env-file':'envFile','--title':'title','--author':'author','--digest':'digest','--source-url':'sourceUrl'};
  for (let i=0;i<argv.length;i++) {
    const arg = argv[i];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--no-comment') options.noComment = true;
    else if (flags[arg]) { assert(argv[i+1] && !argv[i+1].startsWith('--'), `Missing value for ${arg}`); options[flags[arg]] = argv[++i]; }
    else if (!arg.startsWith('--') && !options.input) options.input = arg;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  assert(options.input && options.plan, 'Usage: node publish.mjs <article.html|article.md> --plan <image-plan.json> [--dry-run] [--env-file <file>]');
  return options;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await publish(args(process.argv.slice(2))), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
