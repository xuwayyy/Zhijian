import assert from 'node:assert/strict';
import test from 'node:test';
import {analyze} from '../app/citations.js';

const row=(str,y,x=45,w=0,h=10)=>({str,x,y,w:w||str.length*5,h});
const sheet=(...items)=>({width:600,height:800,items:items.flat()});
const lines=(...strings)=>strings.map((s,i)=>row(s,80+14*i));
const simple='[1] K. He, X. Zhang, S. Ren, and J. Sun. Deep residual learning for image recognition. In CVPR, 2016.';
test('Full-width Chinese and GBT 7714',()=>{
  const s='研究现状［１， ２］表明，学习方法【2】有效。';
  const {references:r,hits:h}=analyze([sheet(lines(s,'参考文献','［1］ 张三，李四，王五，等．深度学习中的注意力机制［J］．计算机学报，2023，46(6)：60-72。','[2] 陈强. 图神经网络综述 [C]// 人工智能大会, 2019.'))]);
  assert.equal(r.length,2);assert.equal(h.length,2);
  assert.deepEqual(h.map(hit=>hit.ids),[['1','2'],['2']]);
  assert.equal(s.slice(h[0].spans[0].start,h[0].spans[0].end),'［１， ２］');
  assert.equal(r[0].title,'深度学习中的注意力机制');
  assert.equal(r[0].authors,'张三,李四,王五,等');
  assert.equal(r[0].year,'2023');assert.equal(r[1].title,'图神经网络综述');
});
test('No scanned-text hallucination',()=>{
  assert.deepEqual(analyze([sheet()]),{references:[],hits:[]});
  const x=analyze([sheet(lines('Study [1]','1. Introduction','2. Methods','3. Conclusion'))]);
  assert.equal(x.references.length,0);
});
test('IEEE, multiple runs and cross-line [1, 2–4]',()=>{
 const {references:r,hits:h}=analyze([sheet(row('See [',110),row('1,',110,70),row('2–4].',124),row('References',250),
 row('[1] A. B. Lee and C. Zhang, “Heading One,” Journal, 2011.',275),
 row('[2] S. Chen. Second method. 2012.',290),
 row('[3] S. Chen. Third method. 2013.',304),
 row('[4] S. Chen. Fourth method. 2014.',318))]);
 assert.equal(r.length,4);assert.equal(h.length,2);
 assert.deepEqual(h.map(u=>u.ids),[r.map(u=>u.id),r.map(u=>u.id)]);
 assert.equal(r[0].title,'Heading One');assert.equal(r[0].authors,'A. B. Lee and C. Zhang');
 assert.equal(r[2].title,'Third method');assert.equal(r[3].year,'2014');
 assert.equal(h[0].spans[1].index,1);assert.ok(h[1].y>h[0].y);
});
test('Wrapped titles across pages and numbered list',()=>{
 const x=analyze([sheet(lines('Result [2] and [1].','References','1. D. Jones. Automatic de-')),sheet(lines('tection of labels. 2021.','2. P. Sun. Another study. 2020.','Appendix A','Text [1]'))]);
 assert.equal(x.references.length,2);assert.equal(x.references[0].title,'Automatic detection of labels');
 assert.equal(x.references[1].page,2);assert.equal(x.hits.length,3);
 assert.equal(x.references[1].raw,'P. Sun. Another study. 2020.');
});
test('Two column references sorted by reading order',()=>{
 const x=analyze([sheet(lines('See [1-6].')),
  sheet(row('References',60),
  [1,2,3,4,5,6].map(n=>row('['+n+'] D. Jones. Title '+n+'. JMLR, 2023.',100+15*((n-1)%3),n<=3?50:325,212)))]);
 assert.equal(x.references.length,6);assert.equal(x.hits.length,1);
 assert.equal(x.references[5].title,'Title 6');assert.equal(x.hits[0].ids.length,6);
});
test('Author-year, Smith et al., Chinese citation, grouped citations and unmatched year',()=>{
 const x=analyze([sheet(lines('Smith et al. (2020) report a result. (Smith, 2020; Jones & Lee, 2021).',
 '中文摘要参考张三等（2019）和张三（2019）。','Other authors (2019).','References',
 'Smith, A., & Wu, J. (2020). Learning attention. Journal, 11, 59-70.',
 'Jones, P., & Lee, D. (2021). Neural nets. Science, 15(6), 1-6.',
 '张三, 李四. (2019). 中文标题. 计算机学报.'))]);
 assert.equal(x.references.length,3);assert.equal(x.hits.length,5);
 assert.deepEqual(x.hits.map(h=>h.ids),[['a1'],['a1'],['a2'],['a3'],['a3']]);
 assert.equal(x.references[0].title,'Learning attention');
 assert.equal(x.references[1].authors,'Jones, P., & Lee, D.');
 assert.equal(x.references[2].title,'中文标题');
});
test('Superscript reference and another unusual index',()=>{
 const x=analyze([sheet(row('Method',120,50,34),row('1',116,84,4,6),row('References',200),row(simple,214))]);
 assert.equal(x.hits.length,1);assert.equal(x.hits[0].ids[0],'1');
});
test('No references heading, long year-like arXiv identifier',()=>{
 const x=analyze([sheet(lines('We cite [1].','See also [2].',simple,'[2] F. Wang. Some research. arXiv:1905.03223, 2019.'))]);
 assert.equal(x.references.length,2);assert.equal(x.references[1].year,'2019');
 assert.equal(x.hits.length,2);
});
test('Parenthesized references with a numbered bibliography',()=>{
 const x=analyze([sheet(lines('As previously reported (2, 1).','Eq. (2) is independent.','References',
 '(1) M. Last. One. Nature, 2010.','(2) P. Doe. Two. Science, 2019.'))]);
 assert.equal(x.hits.length,1);assert.deepEqual(x.hits[0].ids,['2','1']);
});

test('Citation keys, repeated keys and unsupported entries',()=>{
 const x=analyze([sheet(lines('See [AB+22, Zn21]. [BERT] and [UNK00] are unrelated.','References',
 '[AB+22] D. Albert et al. Study of literature. IEEE, 2022.',
 '[Zn21] Y. Zhan. Academic reading. IEEE, 2021.'))]);
 assert.equal(x.hits.length,1);assert.deepEqual(x.hits[0].ids,['AB+22','Zn21']);
 assert.equal(x.references[1].label,'[Zn21]');
});
test('Surname-first authors and initials',()=>{
 const x=analyze([sheet(lines('As above 〔1〕.', 'References',
 '[1] Smith, J. Neural Models. JMLR. 2020.',
 '[2] Chu XY, Wang Q. My new project[J]. Journal, 2010.',
 '[3] L. Van der Maaten, G. E. Hinton. An important paper. Nature 2009.',
 '[4] Wang J. et al. ML methods. A Journal, 2021.',
 '[5] Smith J, Doe A. Title. Journal. 2020.'))]);
 assert.deepEqual(x.references.map(r=>r.title),['Neural Models','My new project','An important paper','ML methods','Title']);
 assert.deepEqual(x.hits[0].ids,['1']);
});
test('Named citation destination without a recognized heading', async()=>{
  const {linkedExcerpt}=await import('../app/citations.js');
  const p=sheet(lines('Archive',simple,'[2] J. Lee. Another title. 2022.'));
  assert.equal(linkedExcerpt(p,1,45,85),simple);
  assert.equal(linkedExcerpt(p,1,450,85),'');
});
