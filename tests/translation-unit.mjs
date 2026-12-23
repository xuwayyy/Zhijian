import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {definition, annotations, cleanText, prepare, polish, chunks} from '../app/glossary.js';

test('PDF line breaks, ligatures and technical compounds', () => {
  assert.equal(cleanText('repre-\nsentation of self-\nattention and ﬁne-\ntuning'), 'representation of self-attention and fine-tuning');
  assert.equal(cleanText('As a re-\nsult, in-\nstead of learn-\ning'), 'As a result, instead of learning');
  assert.equal(cleanText('convo\u00ad\nlutional \n  neural  networks'), 'convolutional neural networks');
  assert.equal(cleanText('model X = a − b, 12.5% [42]'), 'model X = a − b, 12.5% [42]');
});

test('specialist lookups, alternate spellings and plurals', () => {
  for (const [en, zh] of Object.entries({
    'Multi-Head Self-Attention': '多头自注意力', 'attention': '注意力',
    'Attention mechanisms.': '注意力机制', 'robust': '鲁棒的，稳健的',
    'embedding': '嵌入向量', 'Embeddings': '嵌入向量', 'loss functions': '损失函数',
    'LLMs': '大语言模型', 'LoRA': '低秩适配', 'RAG': '检索增强生成',
    'Self-supervised learning': '自监督学习', 'gradient descent': '梯度下降',
    'CNNs': '卷积神经网络', 'ablation studies': '消融实验', 'MixED precision': '混合精度',
    'cross–entropy loss': '交叉熵损失', 'state-of-the-art': '当前最优水平',
    'fine-tuning': '微调', 'convergence': '收敛', 'outperforms': '表现优于'
  })) assert.equal(definition(cleanText(en))?.zh, zh, en);
  assert.match(definition('Transformer').zh, /注意力/);
  assert.equal(definition('unexpected sentence ending in loss'), undefined);
});

test('longest terms win, no partial words, duplicates or unrelated text', () => {
  const found = annotations('Our multi-head self-attention uses attention weights. Attention weights are useful.');
  assert.deepEqual(found, [
    {en: 'multi-head self-attention', zh: '多头自注意力'},
    {en: 'attention weights', zh: '注意力权重'}
  ]);
  assert.equal(annotations('transformership inattention preconditioning').length, 0);
  assert.equal(annotations('Queries in CNNs and RNNs use gradient descent and early stopping with dropout and embeddings.').length, 4);
});

test('preserve model terminology through reordering, reject lost or duplicate placeholders', () => {
  const {input, restore} = prepare('The Transformer uses self-attention.');
  const [first, second] = input.match(/[A-Z]{2}\d\d/g);
  assert.equal(restore(second + '用于' + first + '。'), '自注意力用于Transformer。');
  assert.equal(restore(first + '没有译完'), null);
  assert.equal(restore(first + first + second), null);
  const literal = 'XA12 is a Transformer.';
  assert.equal(prepare(literal).input, literal);
  assert.match(prepare('The sparse mixture of experts (SMoE) uses MHA.').input, /\(SMoE\) uses MHA/);
  assert.equal(polish('Transformer model', '变形金刚型号'), 'Transformer模型');
  assert.equal(polish('at 1,000 steps', '在1,000步时, 结果为0.75。'), '在1,000步时，结果为0.75。');
});

test('split paragraphs in bounded chunks, keep numbers intact', () => {
  const short = 'Our score is 91.7%. We evaluate on three datasets.';
  assert.deepEqual(chunks(short), ['Our score is 91.7%.', 'We evaluate on three datasets.']);
  const long = 'The convolutional network '.repeat(140).trim();
  const parts = chunks(long);
  assert.equal(parts.join(' '), long);
  assert.ok(parts.every(s => s.length > 0 && s.length <= 460));
});

test('packaged English to Chinese resources match upstream metadata', () => {
  const folder = new URL('../app/vendor/mt/', import.meta.url);
  const files = JSON.parse(readFileSync(new URL('metadata.json', folder)));
  assert.deepEqual(files.map(f => f.fileType).sort(), ['lex', 'model', 'srcvocab', 'trgvocab']);
  for (const file of files) {
    assert.equal(file.fromLang, 'en');
    assert.equal(file.toLang, 'zh-Hans');
    const data = readFileSync(new URL(file.name, folder));
    assert.equal(createHash('sha256').update(data).digest('hex'), file.hash);
  }
});
