import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { prepare, publish, verifyDraft } from './publish.mjs';

const coverPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

function fixture(t, count = 2) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'feng-wechat-中文 空格-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  // Tiny PNG-signature buffers are only upload/mock fixtures, never production art.
  const bytes = n => Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.from(`test-only-${n}`)]);
  fs.writeFileSync(path.join(dir,'cover.png'), coverPng);
  fs.writeFileSync(path.join(dir,'.env'), 'WECHAT_APP_ID=test-account\nWECHAT_APP_SECRET=test-secret\n');
  const headings = Array.from({length:count},(_v,i) => `第${i+1}节`);
  const source = '# 测试标题\n\n保持原文 English words。\n\n' + headings.map((h,i) => `## ${h}\n\n这是第${i+1}节，[原始链接](https://example.com/?a=1&b=2)。`).join('\n\n');
  fs.writeFileSync(path.join(dir,'source.md'),source);
  const body = headings.map((h,i) => {
    fs.writeFileSync(path.join(dir,`${i+1}.png`),bytes(i));
    return {id:`body-${i+1}`,file:`${i+1}.png`,anchor:{tag:'h2',text:h}};
  });
  const html = '<h1>测试标题</h1><p>保持原文 English words。</p>' + headings.map((h,i) => `<h2>${h}</h2><img src='${i+1}.png' style='width:100%;max-width:100%;height:auto;display:block'><p>这是第${i+1}节，<a href="https://example.com/?a=1&amp;b=2">原始链接</a>。</p>`).join('');
  fs.writeFileSync(path.join(dir,'article.html'), `<!doctype html><html><body><button>preview shell only</button><!-- ARTICLE HTML START -->${html}<!-- ARTICLE HTML END --></body></html>`);
  const plan = {title:'测试标题',author:'封学长',digest:'保持原文。',source_file:'source.md',style_id:'black-gold',cover:{file:'cover.png'},body};
  fs.writeFileSync(path.join(dir,'image-plan.json'),JSON.stringify(plan));
  return {dir,html,plan,options:{input:path.join(dir,'article.html'),plan:path.join(dir,'image-plan.json'),envFile:path.join(dir,'.env')}};
}

function server({readbackFail = false, uncertain = false, rejected = false, failUploadAt = 0} = {}) {
  const calls = [], bodies = []; let article, uploadCount = 0, failRead = readbackFail;
  const response = data => ({ok:true,status:200,json:async()=>data});
  const fetcher = async (input,init={}) => {
    const url = new URL(input), route = url.pathname.replace('/cgi-bin/',''); calls.push(route);
    if (route === 'token') return response({access_token:'test-token'});
    assert.equal(url.searchParams.get('access_token'),'test-token');
    if (route === 'material/add_material') {
      assert.equal(url.searchParams.get('type'),'image');
      assert.ok(init.body instanceof FormData); return response({media_id:`material-${calls.length}`,url:`https://mmbiz.qpic.cn/library/${calls.length}/0`});
    }
    if (route === 'media/uploadimg') {
      uploadCount++;
      if (uploadCount === failUploadAt) throw new Error('mock disconnect');
      return response({url:`http://mmbiz.qpic.cn/test/image-${uploadCount}/0?wx_fmt=png`});
    }
    const payload = JSON.parse(init.body); bodies.push(payload);
    if (route === 'draft/add') {
      if (uncertain) throw new Error('mock disconnect');
      if (rejected) return response({errcode:48001,errmsg:'not permitted'});
      article = payload.articles[0]; return response({media_id:'draft-123'});
    }
    if (route === 'draft/get') {
      if (failRead) { failRead=false; throw new Error('mock readback failed'); }
      return response({news_item:[{...article,content:article.content.replaceAll('http://mmbiz','https://mmbiz').replaceAll('/0?','/640?')}]});
    }
    throw new Error('Unexpected mock route');
  };
  return {fetcher,calls,bodies};
}

test('dry run preserves source and checks one image per subheading, Chinese paths and single quotes', async t => {
  for (const count of [0,1,5,9]) {
    const f = fixture(t,count);
    fs.unlinkSync(f.options.envFile);
    const result = await publish({...f.options,dryRun:true},()=>{throw new Error('Dry run must not contact API');});
    assert.equal(result.subheadingCount,count); assert.equal(result.plannedBodyImages,count); assert.equal(result.sourceLinksMatch,true);
    assert.equal(fs.existsSync(path.join(f.dir,'draft-result.json')),false);
  }
});

test('text mutations, English word joining and changed links fail before network', async t => {
  for (const [oldText,newText] of [['保持原文','擅自改写'],['English words','Englishwords'],['a=1&amp;b=2','a=2&amp;b=2']]) {
    const f=fixture(t); fs.writeFileSync(f.options.input,fs.readFileSync(f.options.input,'utf8').replace(oldText,newText));
    await assert.rejects(publish({...f.options,dryRun:true}),/differs? from source/);
    assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'validation.json'))).passed,false);
  }
});

test('missing images, oversize images and duplicate image bytes fail', async t => {
  const missing=fixture(t); fs.unlinkSync(path.join(missing.dir,'1.png'));
  await assert.rejects(prepare(missing.options.input,missing.options.plan),/ENOENT/);
  const large=fixture(t); fs.appendFileSync(path.join(large.dir,'1.png'),Buffer.alloc(1024*1024));
  await assert.rejects(prepare(large.options.input,large.options.plan),/1 MiB/);
  const same=fixture(t); fs.copyFileSync(path.join(same.dir,'1.png'),path.join(same.dir,'2.png'));
  await assert.rejects(prepare(same.options.input,same.options.plan),/different image contents/);
});

test('wrong anchors and image order fail', async t => {
  const f=fixture(t); f.plan.body.reverse(); fs.writeFileSync(f.options.plan,JSON.stringify(f.plan));
  await assert.rejects(prepare(f.options.input,f.options.plan),/Anchor/);
  f.plan.body.reverse(); f.plan.body[0].anchor.text='不存在';fs.writeFileSync(f.options.plan,JSON.stringify(f.plan));
  await assert.rejects(prepare(f.options.input,f.options.plan),/Anchor/);
});

test('preview shell is excluded but forbidden body attributes fail', async t => {
  const f=fixture(t); fs.writeFileSync(f.options.input,fs.readFileSync(f.options.input,'utf8').replace('<h2>','<h2 onclick="bad()">'));
  await assert.rejects(prepare(f.options.input,f.options.plan),/event attribute/);
});

test('uploads all materials, normalizes image renditions, verifies and never duplicates a completed draft', async t => {
  const f=fixture(t), mock=server();
  const result=await publish(f.options,mock.fetcher); assert.equal(result.officialDraftReadback,true);
  assert.equal(mock.calls.filter(x=>x==='material/add_material').length,3);
  assert.equal(mock.calls.filter(x=>x==='media/uploadimg').length,2);
  assert.ok(mock.calls.lastIndexOf('material/add_material') < mock.calls.indexOf('media/uploadimg'));
  const manifest = JSON.parse(fs.readFileSync(path.join(f.dir,'image-links.json')));
  const draft = mock.bodies[0].articles[0];
  assert.equal(manifest.cover.file,'cover.png');
  assert.equal(manifest.cover.media_id,draft.thumb_media_id);
  assert.equal(manifest.cover.url,'https://mmbiz.qpic.cn/library/2/0');
  assert.equal(draft.content.includes(manifest.cover.url),false);
  assert.deepEqual(manifest.body.map(image=>image.heading),['第1节','第2节']);
  assert.deepEqual(manifest.body.map(image=>image.url),[1,2].map(n=>'http://mmbiz.qpic.cn/test/image-'+n+'/0?wx_fmt=png'));
  assert.ok(manifest.body.every(image=>draft.content.includes(image.url)));
  await publish(f.options,mock.fetcher);
  assert.equal(mock.calls.filter(x=>x==='draft/add').length,1);
  assert.equal(mock.calls.filter(x=>x==='material/add_material').length,3);
  assert.equal(fs.readFileSync(path.join(f.dir,'draft-result.json'),'utf8').includes('test-secret'),false);
});

test('readback failure leaves draft ID and next execution verifies the same draft', async t => {
  const f=fixture(t), mock=server({readbackFail:true});
  await assert.rejects(publish(f.options,mock.fetcher),/draft\/get/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'draft-result.json'))).media_id,'draft-123');
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'draft-verification.json'))).officialDraftReadback,false);
  assert.equal((await publish(f.options,mock.fetcher)).officialDraftReadback,true);
  assert.equal(mock.calls.filter(x=>x==='draft/add').length,1);
});

test('uncertain submission blocks another draft/add', async t => {
  const f=fixture(t), mock=server({uncertain:true});
  await assert.rejects(publish(f.options,mock.fetcher),/outcome unknown/);
  await assert.rejects(publish(f.options,mock.fetcher),/Previous draft\/add outcome unknown/);
  assert.equal(mock.calls.filter(x=>x==='draft/add').length,1);
});

test('known API rejection is recorded as not_created without secrets', async t => {
  const f=fixture(t), mock=server({rejected:true});
  await assert.rejects(publish(f.options,mock.fetcher),/48001/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.dir,'submission-state.json'))).status,'not_created');
});

test('upload cache recovers a partial failure without re-uploading successful assets', async t => {
  const f=fixture(t), mock=server({failUploadAt:2});
  await assert.rejects(publish(f.options,mock.fetcher),/outcome unknown/);
  const result=await publish(f.options,mock.fetcher);assert.equal(result.officialDraftReadback,true);
  assert.equal(mock.calls.filter(x=>x==='material/add_material').length,3);
  assert.equal(mock.calls.filter(x=>x==='media/uploadimg').length,3);
});

test('changed content after creation does not create another draft', async t => {
  const f=fixture(t), mock=server(); await publish(f.options,mock.fetcher);
  fs.writeFileSync(path.join(f.dir,'cover.png'),Buffer.concat([coverPng,Buffer.from('changed')]));
  await assert.rejects(publish(f.options,mock.fetcher),/different content\/account/);
  assert.equal(mock.calls.filter(x=>x==='draft/add').length,1);
});

test('readback compares image identities and ordering, not only count', () => {
  const request={title:'A',author:'',digest:'',thumb_media_id:'cover',content:'<p>A &amp; B</p><img src="https://mmbiz.qpic.cn/a/0"><img src="https://mmbiz.qpic.cn/b/0">'};
  const changed={...request,content:request.content.replace('/a/0','/b/640').replace('/b/0','/a/640')};
  assert.equal(verifyDraft(changed,request).imagesMatch,false);
});

test('all five styles and Markdown fallback run through the same source checks', async t => {
  for (const style of ['black-gold','jade-landscape','violet-flow','pearl-satin','ink-editorial']) {
    const f=fixture(t,1);f.plan.style_id=style;fs.writeFileSync(f.options.plan,JSON.stringify(f.plan));
    const md=fs.readFileSync(path.join(f.dir,'source.md'),'utf8').replace('## 第1节','## 第1节\n\n![测试](1.png)');
    const file=path.join(f.dir,'article.md');fs.writeFileSync(file,md);
    const result=await publish({...f.options,input:file,dryRun:true});
    assert.equal(result.style,style);assert.equal(result.sourceTextMatches,true);
  }
});

test('existing source images cannot be dropped', async t => {
  const f=fixture(t,1);
  fs.appendFileSync(path.join(f.dir,'source.md'),'\n\n![原图](original.png)');
  await assert.rejects(prepare(f.options.input,f.options.plan),/Original article images/);
});

test('each original subheading needs its own image even when it is short', async t => {
  const f=fixture(t);
  f.plan.body.pop();
  fs.writeFileSync(f.options.plan,JSON.stringify(f.plan));
  fs.writeFileSync(f.options.input,f.html.replace(/<img src='2.png'[^>]*>/,''));
  await assert.rejects(prepare(f.options.input,f.options.plan),/one image per subheading/);
});

test('nested and repeated headings use document order, with no image crossing into the next section', async t => {
  const f=fixture(t,3), source=path.join(f.dir,'source.md');
  fs.writeFileSync(source,fs.readFileSync(source,'utf8').replace('## 第2节','### 第2节').replace('## 第3节','## 第1节'));
  f.plan.body[1].anchor.tag='h3'; f.plan.body[2].anchor.text='第1节';
  fs.writeFileSync(f.options.plan,JSON.stringify(f.plan));
  const html=f.html.replace('<h2>第2节</h2>','<h3>第2节</h3>').replace('<h2>第3节</h2>','<h2>第1节</h2>');
  fs.writeFileSync(f.options.input,html);
  await prepare(f.options.input,f.options.plan);
  const image=html.match(/<img [^>]*>/)[0];
  fs.writeFileSync(f.options.input,html.replace(image,'').replace('</h3>','</h3>'+image));
  await assert.rejects(prepare(f.options.input,f.options.plan),/outside its anchored section/);
  fs.writeFileSync(f.options.input,html.replace(/h3>/g,'p>'));
  await assert.rejects(prepare(f.options.input,f.options.plan),/subheading/);
});

test('reject a non-square cover before uploading anything', async t => {
  const f=fixture(t), mock=server(), wide=Buffer.from(coverPng);
  wide.writeUInt32BE(2,16);
  fs.writeFileSync(path.join(f.dir,'cover.png'),wide);
  await assert.rejects(publish(f.options,mock.fetcher),/1:1/);
  assert.deepEqual(mock.calls,[]);
});

test('identical WeChat links for different illustrations prevent submission', async t => {
  const f=fixture(t), mock=server();
  const fetcher=async (input,init) => new URL(input).pathname.endsWith('/media/uploadimg')
    ? {ok:true,json:async()=>({url:'https://mmbiz.qpic.cn/shared/0'})}
    : mock.fetcher(input,init);
  await assert.rejects(publish(f.options,fetcher),/Duplicate WeChat URL/);
  assert.equal(mock.calls.includes('draft/add'),false);
});

test('no headings creates a cover-only draft while keeping the original WeChat image', async t => {
  const f=fixture(t,0), mock=server(), url='https://mmbiz.qpic.cn/original/0';
  fs.appendFileSync(path.join(f.dir,'source.md'),'\n\n![原图]('+url+')');
  fs.writeFileSync(f.options.input,f.html+'<img src="'+url+'" style="width:100%;height:auto">');
  const result=await publish(f.options,mock.fetcher);
  assert.equal(result.officialDraftReadback,true);
  assert.equal(mock.calls.filter(x=>x==='material/add_material').length,1);
  assert.equal(mock.calls.includes('media/uploadimg'),false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.dir,'image-links.json'))).body,[{url}]);
});
