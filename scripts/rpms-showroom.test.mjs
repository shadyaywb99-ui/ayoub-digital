import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');

test('four independent project sections with RPMS first on every homepage',async()=>{
  for (const prefix of ['', 'en-', 'de-']) {
    const html=await read(prefix+'index.html');
    const stack=html.match(/<section class="project-stack"[\s\S]*?<\/section>/)[0];
    const sections=[...stack.matchAll(/<article class="spot project-showcase([^"]*)" id="featured-([^"]+)"[\s\S]*?<\/article>/g)];
    assert.deepEqual(sections.map(x=>x[2]),['rpms','operations','restaurant','clinic']);
    for(let i=0;i<sections.length;i++){
      const section=sections[i][0];
      assert.equal(sections[i][1].includes('project-reverse'),i%2===1);
      const images=[...section.matchAll(/<img [^>]*src="([^"]+)"/g)].map(x=>x[1]);
      assert.equal(images.length,2);
      assert.equal(images[1].replace(/-mobile(?=\.[^.]+$)/,''),images[0]);
      for(const src of images)await access(new URL('../'+src,import.meta.url));
      assert.match(section,/#contact/);
      assert.match(section,/class="device-case-note"/);
      assert.match(stack,new RegExp('href="#featured-'+sections[i][2]+'"'));
    }
    assert.match(sections[0][0],/href="#rpms"/);
    assert.doesNotMatch(sections[0][0],/demo\.html/);
    assert.doesNotMatch(html,/spu-rpms\.netlify\.app/);
    assert.doesNotMatch(stack,/class="switcher"|data-img=|class="motion"/);
    assert.match(html,/src="project-reveal\.js\?v=1"/);
    const card=html.match(/<article id="rpms"[\s\S]*?<\/article>/)[0];
    assert.equal([...card.matchAll(/<a\b/g)].length,1);
    assert.match(card,/#contact/);
  }
});
test('reveal is progressive, honors reduced motion, and quote-only cards stay safe',async()=>{
  const js=await read('project-reveal.js');
  assert.match(js,/prefers-reduced-motion/);
  assert.match(js,/IntersectionObserver/);
  assert.match(js,/observer\.unobserve/);
  assert.doesNotMatch(js,/setInterval|setTimeout/);
  const css=await read('devices.css');
  assert.match(css,/project-showcase\.project-reverse/);
  assert.match(css,/@media\(max-width:980px\)/);
  const showcase=await read('showcase.js');
  assert.match(showcase,/if \(!demo\) continue/);
});

test('portfolio uses original RPMS screenshots and clearly labels the founder brand concept',async()=>{
  for (const prefix of ['', 'en-', 'de-']) {
    const asset=prefix===''?'ar-rpms-real':'en-rpms-real';
    for (const page of ['index.html','work.html']) {
      const html=await read(prefix+page);
      const card=html.match(/<article id="rpms"[\s\S]*?<\/article>/)[0];
      assert.ok(card.includes('src="'+asset+'.svg"'));
      if(page==='index.html'){
        const founder=html.match(/<section class="flow-story founder-profile" id="founder"[\s\S]*?<\/section>/)[0];
        assert.match(founder,/src="founder\.jpg"/);
        assert.match(founder,/class="founder-visual-label"/);
        assert.match(founder,/href="#contact"/);
        assert.doesNotMatch(founder,/تصميم توضيحي بالذكاء الاصطناعي|AI illustration|KI-Visualisierung/);
      }
      if(page==='index.html'){
        const section=html.match(/<article class="spot project-showcase" id="featured-rpms"[\s\S]*?<\/article>/)[0];
        assert.ok(section.includes('src="'+asset+'.svg"'));
        assert.ok(section.includes('src="'+asset+'-mobile.svg"'));
      }
    }
    for(const suffix of ['.svg','-mobile.svg']){
      const svg=await read(asset+suffix);
      assert.match(svg,/data:image\/jpeg;base64,\/9j\//);
      assert.match(svg,/Actual RPMS frontend screenshot using isolated sample data/);
    }
  }
});
