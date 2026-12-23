// Format: alias|alias=definition[=short form]. A leading * protects a
// particularly ambiguous noun in running text. A third field is the shorter
// rendering to use in sentences (e.g. preserve architecture names).
const technical = `
*transformer=Transformer（基于注意力的神经网络架构）=Transformer
*transformer model=Transformer模型
*transformer architecture=Transformer架构
*mixtral=Mixtral（稀疏混合专家语言模型）=Mixtral
*mistral=Mistral（语言模型）=Mistral
*llama=Llama（大语言模型）=Llama
*deepseek=DeepSeek（大语言模型系列）=DeepSeek
*qwen=通义千问（大语言模型系列）=Qwen
*attention=注意力
*attention mechanism=注意力机制
*self attention|selfattention=自注意力
*self attention mechanism=自注意力机制
*multi head attention|multihead attention|mha=多头注意力
*multi head self attention|multihead self attention|mhsa=多头自注意力
*masked self attention=掩码自注意力
*cross attention=交叉注意力
*scaled dot product attention=缩放点积注意力
*dot product attention=点积注意力
*attention head=注意力头
*attention weight=注意力权重
*attention score=注意力分数
*attention map=注意力图
*positional encoding|position encoding=位置编码
*positional embedding|position embedding=位置嵌入
*rotary position embedding|rotary positional embedding|rope=旋转位置嵌入
*word embedding=词嵌入
*word representation=词表示
*contextualized representation=上下文相关表示
*bidirectional representation=双向表示
*language representation model=语言表示模型
*language representation=语言表示
*unlabeled text|unlabelled text=无标注文本
*token embedding=词元嵌入
*embedding layer=嵌入层
*embedding=嵌入向量
*token=词元
*tokenizer=分词器
*tokenization=词元化
*subword=子词
*vocabulary=词表
*prompt=提示词
*prompt engineering=提示工程
*prompt tuning=提示微调
*context window=上下文窗口
*in context learning|icl=上下文学习
*chain of thought|cot=思维链
*language modeling|language modelling=语言建模
*large language model=大语言模型
*pretrained language model|pre trained language model=预训练语言模型
*masked language model=掩码语言模型
*vision language model=视觉语言模型
*retrieval augmented generation=检索增强生成
*instruction tuning=指令微调
*instruction following=指令遵循
*supervised fine tuning|supervised finetuning=监督微调
*fine tuning|finetuning=微调
*parameter efficient fine tuning|peft=参数高效微调
*pretraining|pre training=预训练
*low rank adaptation=低秩适配
*knowledge distillation=知识蒸馏
*knowledge graph=知识图谱
*beam search=束搜索
*key value cache|kv cache=键值缓存
*sequence transduction=序列转换
*sequence to sequence|seq2seq=序列到序列
*machine translation=机器翻译
*natural language processing=自然语言处理
*named entity recognition|ner=命名实体识别
*sentiment analysis=情感分析
*text generation=文本生成
*question answering=问答
*natural language inference=自然语言推理
*language inference=语言推理
*word segmentation=分词
*recurrence=循环结构
*recurrent neural network=循环神经网络
*convolutional neural network=卷积神经网络
*graph neural network=图神经网络
*deep neural network=深度神经网络
*feed forward network|feedforward network=前馈网络
*feed forward neural network|feedforward neural network=前馈神经网络
*multi layer perceptron|multilayer perceptron=多层感知机
*long short term memory=长短期记忆网络
*mixture of experts|mixture of expert=混合专家模型
*sparse mixture of experts=稀疏混合专家模型
*feedforward block|feed forward block=前馈模块
*router network=路由网络
*gating network=门控网络
*backbone|backbone network=主干网络
*residual network|residual net=残差网络
*residual function=残差函数
*skip path=跳跃路径
*output layer=输出层
*input layer=输入层
*layer input=层输入
*residual connection=残差连接
*residual block=残差块
*residual learning=残差学习
*skip connection=跳跃连接
*hidden state=隐藏状态
*hidden layer=隐藏层
*fully connected layer=全连接层
*linear layer=线性层
*convolutional layer=卷积层
*pooling layer=池化层
*max pooling=最大池化
*average pooling=平均池化
*batch normalization|batch norm|batchnorm=批归一化
*layer normalization|layer norm|layernorm=层归一化
*normalization=归一化
*dropout=随机失活（Dropout）=Dropout
*activation function=激活函数
*loss function=损失函数
*loss=损失
*cross entropy loss=交叉熵损失
*cross entropy=交叉熵
*contrastive loss=对比损失
*objective function=目标函数
*weight decay=权重衰减
*learning rate=学习率
*mini batch|minibatch=小批量
*batch size=批大小
*epoch=训练轮次=轮
*overfitting|over fitting=过拟合
*underfitting|under fitting=欠拟合
*regularization|regularisation=正则化
*backpropagation|back propagation=反向传播
*forward pass=前向传播
*backward pass=反向传播
*gradient descent=梯度下降
*stochastic gradient descent=随机梯度下降
*gradient clipping=梯度裁剪
*gradient accumulation=梯度累积
*vanishing gradient=梯度消失
*exploding gradient=梯度爆炸
*hyperparameter|hyper parameter=超参数
*early stopping=早停
*ground truth=真实标签
*training set=训练集
*validation set=验证集
*test set=测试集
*data augmentation=数据增强
*downstream task=下游任务
*upstream task=上游任务
*pretext task=前置任务
*generalization|generalisation=泛化能力
*generalization ability|generalization capability=泛化能力
*robustness=鲁棒性
*inference=推理
*transfer learning=迁移学习
*supervised learning=监督学习
*unsupervised learning=无监督学习
*self supervised learning=自监督学习
*semi supervised learning=半监督学习
*contrastive learning=对比学习
*representation learning=表示学习
*reinforcement learning=强化学习
*continual learning=持续学习
*federated learning=联邦学习
*multi task learning=多任务学习
*meta learning=元学习
*few shot learning=小样本学习
*zero shot learning=零样本学习
*ablation study|ablation studies|ablation experiment=消融实验
*ablation=消融
*baseline=基线方法
*perplexity=困惑度
*precision=精确率
*mixed precision=混合精度
*half precision=半精度
*full precision=全精度
*double precision=双精度
*single precision=单精度
*recall=召回率
*accuracy=准确率
*average precision=平均精确率
*mean average precision=平均精确率均值
*true positive=真正例
*false positive=假正例
*true negative=真负例
*false negative=假负例
*mean squared error|mse=均方误差
*root mean squared error|rmse=均方根误差
*mean absolute error|mae=平均绝对误差
*cosine similarity=余弦相似度
*dot product=点积
*matrix multiplication=矩阵乘法
*covariance matrix=协方差矩阵
*likelihood function=似然函数
*maximum likelihood estimation|mle=最大似然估计
*latent space=潜在空间
*latent variable=潜变量
*generative adversarial network=生成对抗网络
*diffusion model=扩散模型
*variational autoencoder=变分自编码器
*autoencoder|auto encoder=自编码器
*vision transformer=视觉Transformer
*feature map=特征图
*feature extraction=特征提取
*feature representation=特征表示
*receptive field=感受野
*bounding box=边界框
*object detection=目标检测
*semantic segmentation=语义分割
*instance segmentation=实例分割
*image classification=图像分类
*image segmentation=图像分割
*computer vision=计算机视觉
*point cloud=点云
*super resolution=超分辨率
*computational complexity=计算复杂度
*time complexity=时间复杂度
*space complexity=空间复杂度
*computational cost=计算开销
*quantization|quantisation=量化
*pruning=剪枝
*throughput=吞吐量
*latency=延迟
*memory footprint=内存占用
*active parameter=激活参数
*model parallelism=模型并行
*data parallelism=数据并行
*tensor parallelism=张量并行
*pipeline parallelism=流水线并行
*distributed training=分布式训练
*training time=训练时间
*inference time=推理时间
*learning objective=学习目标
*training objective=训练目标
*training data=训练数据
*reward model=奖励模型
*policy gradient=策略梯度
*world model=世界模型
*message passing=消息传递
*adjacency matrix=邻接矩阵
*graph convolutional network=图卷积网络
*graph attention network=图注意力网络
*node classification=节点分类
*link prediction=链接预测
*noise schedule=噪声调度
*denoising=去噪
*text to image=文本生成图像
*image captioning=图像描述生成
*image retrieval=图像检索
*optical flow=光流
*checkpoint=检查点
*scaling law=缩放定律
*decision tree=决策树
*random forest=随机森林
*support vector machine=支持向量机
*principal component analysis=主成分分析
*logistic regression=逻辑回归
*linear regression=线性回归
*out of distribution=分布外
*domain adaptation=领域自适应
`;


// Additional terms for lookups and bilingual annotations only. In sentences
// these stay in context, so e.g. a verb like "train" isn't forced into a noun.
const related = `
deep learning=深度学习
machine learning=机器学习
artificial intelligence|ai=人工智能
neural network|nn=神经网络
foundation model=基础模型
language model|lm=语言模型
llm=大语言模型
vlm=视觉语言模型
nlp=自然语言处理
cv=计算机视觉
cnn=卷积神经网络
rnn=循环神经网络
lstm=长短期记忆网络
gru=门控循环单元
gan=生成对抗网络
gnn=图神经网络
gcn=图卷积网络
vit=视觉Transformer
vae=变分自编码器
mlp=多层感知机
ffn=前馈神经网络
bert=基于Transformer的双向编码器表示
gpt=生成式预训练Transformer
resnet=深度残差网络
moe=混合专家模型
smoe=稀疏混合专家模型
rag=检索增强生成
rlhf=基于人类反馈的强化学习
rl=强化学习
ppo=近端策略优化
dpo=直接偏好优化
sft=监督微调
lora=低秩适配
svm=支持向量机
pca=主成分分析
sgd=随机梯度下降
adam=自适应矩估计优化器
adamw=使用解耦权重衰减的Adam优化器
relu=修正线性单元
gelu=高斯误差线性单元
softmax=归一化指数函数
sigmoid=S形激活函数
bleu=BLEU（衡量机器译文与参考译文相似度的指标）
f1|f1 score=F1分数（精确率与召回率的调和平均值）
iou=交并比
auc=曲线下面积
kl divergence=KL散度（相对熵）
flops=浮点运算量或每秒浮点运算次数
fps=每秒帧数
gpu=图形处理器
cpu=中央处理器
api=应用程序编程接口
sota|state of the art=当前最优水平
end to end=端到端
fine tune|finetune|fine tuned|finetuned=微调
pretrained|pre trained=预训练的
pretrain|pre train=预训练
few shot=小样本
one shot=单样本
zero shot=零样本
autoregressive=自回归的
multimodal|multi modal=多模态的
unimodal=单模态的
encoder=编码器
decoder=解码器
encoder decoder=编码器–解码器
context=上下文
representation=表示
hidden=隐藏的
alignment=对齐
query=查询向量
key=键向量
value=值（注意力机制中指值向量）
head=头（如注意力头或预测头）
mask=掩码
masking=掩码操作
causal=因果的
hallucination=幻觉（模型生成的不实内容）
reasoning=推理
retrieval=检索
corpus|corpora=语料库
sequence=序列
modality|modalities=模态
architecture=架构
recurrent=循环的
convolution=卷积
convolutional=卷积的
residual=残差
kernel=核，卷积核
filter=滤波器
stride=步幅
padding=填充
pooling=池化
patch=图像块
channel=通道
pixel=像素
segmentation=分割
classification=分类
detection=检测
clustering=聚类
regression=回归
feature=特征
activation=激活
neuron=神经元
layer=层
dimension=维度
tensor=张量
scalar=标量
vector=向量
matrix|matrices=矩阵
graph=图
node=节点
edge=边
label=标签
annotation=标注
prediction=预测
reward=奖励
policy|policies=策略
agent=智能体
sampling=采样
distribution=分布
probability|probabilities=概率
variance=方差
bias=偏置，偏差
standard deviation=标准差
entropy=熵
noise=噪声
sparsity=稀疏性
sparse=稀疏的
dense=稠密的
weight=权重
parameter=参数
gradient=梯度
optimization|optimisation=优化
optimizer|optimiser=优化器
objective=优化目标
constraint=约束
convergence=收敛
converge|converges=收敛
invariant=不变的，不变量
invariance=不变性
equivariance=等变性
learnable=可学习的
adaptive=自适应的
discriminative=判别式的
generative=生成式的
stochastic=随机的
deterministic=确定性的
prior=先验
posterior=后验
likelihood=似然
preprocessing=预处理
postprocessing=后处理
interpolation=插值
extrapolation=外推
explainability|interpretability=可解释性
regularizer=正则项
warmup|warm up=预热
domain=领域，域
expert=专家（混合专家模型中的子网络）
iteration=迭代
batch=批次
training=训练
train=训练
trained=已训练的
trainable=可训练的
validation=验证
evaluation=评估
dataset|data set=数据集
benchmark=基准测试
metric=评价指标
performance=性能，表现
robust=鲁棒的，稳健的
scalability=可扩展性
complexity=复杂度
efficiency=效率
parallelism=并行性
parallelizable=可并行化的
bandwidth=带宽
memory=内存，记忆
cache=缓存
pipeline=处理流程，流水线
framework=框架
algorithm=算法
`;
const academic = `
abstract=摘要
introduction=引言
background=背景
related work=相关工作
methodology=方法论，研究方法
experiment=实验
experimental results=实验结果
discussion=讨论
conclusion=结论
limitation=局限性
appendix|appendices=附录
reference=参考文献
figure=图
table=表
equation=公式，方程
theorem=定理
lemma=引理
proof=证明
assumption=假设
hypothesis|hypotheses=假说，假设
approach=方法，途径
paper=论文
exhibit|exhibits=表现出，呈现
sophisticated=复杂精细的，先进的
marginal=边际的，微小的
prevalent=普遍的，常见的
promising=有前景的
novel approach=新方法
model=模型
modeling|modelling=建模
network=网络
method=方法
task=任务
input=输入
output=输出
sample=样本，采样
example=示例，样本
result=结果
comparison=比较，对比
analysis|analyses=分析
component=组成部分，组件
contribution=贡献
propose|proposed|proposes=提出
outperform|outperforms|outperformed=表现优于
achieve|achieves|achieved=取得，达到
demonstrate|demonstrates=表明，证明
illustrate|illustrates=说明，展示
leverage=利用
incorporate=引入，整合
facilitate=促进，使更容易
mitigate=缓解
improve|improves=改进，提升
improvement=改进，提升
novel=新颖的
novelty=创新性
superior=更优的
comparable=相当的，可比的
empirical=实证的，基于实验的
empirically=通过实验，凭经验
quantitative=定量的
qualitative=定性的
significant=显著的
significantly=显著地
substantial=大幅的，实质性的
effective=有效的
efficient=高效的
respectively=分别地
specifically=具体而言
whereas=而，相比之下
however=然而
furthermore=此外
therefore=因此
in contrast=相比之下
in particular=尤其，特别是
with respect to=关于，相对于
in terms of=在……方面
due to=由于
et al=等人
`;

const terms = new Map();
let longest = 0;
for (const list of [technical, related, academic]) {
  for (const line of list.trim().split('\n')) {
    const protect = line.startsWith('*');
    const [names, zh, inline = zh] = (protect ? line.slice(1) : line).split('=');
    for (const name of names.split('|')) {
      terms.set(name, {zh, inline, protect, academic: list === academic});
      longest = Math.max(longest, name.split(' ').length);
    }
  }
}

function lookup(key) {
  return terms.get(key) ?? (key.endsWith('s') && !key.endsWith('ss') && key.length > 3
    ? terms.get(key.slice(0, -1)) : undefined);
}

export function cleanText(raw) {
  // Join broken words across PDF lines, retaining compound terms like self-attention.
  return raw.replace(/[\uFB00-\uFB06]/g, c => c.normalize('NFKC'))
    .replace(/\u00ad[ \t]*\r?\n\s*/g, '').replace(/[\u00ad\u200b\ufeff]/g, '')
    .replace(/[‐‑‒–]/g, '-')
    .replace(/([a-z]+)-[ \t]*\r?\n\s*(?=([a-z]+))/gi, (_, left, right) => {
      const pair = (left + ' ' + right).toLowerCase();
      if (/^(?:self|multi|cross|fine) |^pre train/.test(pair)) return left + '-';
      if (lookup(pair.replace(' ', ''))) return left;
      const compound = lookup(pair) || /^(?:non|semi|low|high|end|to|few|zero|one|long|short|state|of|the|data|english|feed|real|large|small|task|word|sentence|token|encoder) |^(?:in context|out of)/.test(pair);
      return left + (compound ? '-' : '');
    })
    .replace(/\s+/g, ' ').trim();
}

export function definition(text) {
  const key = text.toLowerCase().replace(/^[\s"'“‘(\[]+|[\s"'”’.,:;!?)\]]+$/g, '').replace(/[-\s]+/g, ' ');
  return lookup(key);
}

// Greedy, longest-first, non-overlapping matches on whole words only.
function matches(text) {
  const tokens = [...text.matchAll(/[a-z0-9]+/gi)];
  const found = [];
  for (let i = 0; i < tokens.length; i++) {
    const start = tokens[i].index;
    let best, last;
    for (let j = i; j < Math.min(i + longest, tokens.length); j++) {
      const end = tokens[j].index + tokens[j][0].length;
      const en = text.slice(start, end);
      if (/[^a-z0-9 -]/i.test(en)) break;
      const term = lookup(en.toLowerCase().replace(/[ -]+/g, ' '));
      if (term && !term.academic) {
        best = {start, end, en, term};
        last = j;
      }
    }
    if (best) {
      found.push(best);
      i = last;
    }
  }
  return found;
}

export function annotations(text) {
  const result = new Map();
  for (const item of matches(text).sort((a, b) => Number(b.term.protect) - Number(a.term.protect))) {
    if (!result.has(item.term.zh)) result.set(item.term.zh, item.en);
    if (result.size === 4) break;
  }
  return [...result].map(([zh, en]) => ({en, zh}));
}

// Distinct letter/number pairs reduce confusion between adjacent terms.
// Never show a guessed substitution if the model dropped or changed a marker.
const codes = ['XA12','YB37','ZC53','UD86','VE29','WF64','KG91','RH48'];
export function prepare(text) {
  const slots = [];
  let input = '', from = 0;
  if (!codes.some(c => text.toUpperCase().includes(c))) {
    for (const {start, end, term, en} of matches(text)) {
      if (!term.protect) continue;
      if (/^(mha|mhsa|rope|icl|cot|peft|ner|mse|rmse|mae|mle)$/i.test(en)) continue;
      input += text.slice(from, start) + codes[slots.length];
      slots.push(term.inline);
      from = end;
      if (slots.length === codes.length) break;
    }
  }
  input += text.slice(from);
  return {input, restore(output) {
    if (!slots.length) return output;
    const seen = new Set();
    const result = output.replace(/([A-Z]{2})\s?(\d{2})(?!\d)/ig, (raw, letters, digits) => {
      const index = codes.indexOf(letters.toUpperCase() + digits);
      if (index < 0 || index >= slots.length || seen.has(index)) return raw;
      seen.add(index);
      return slots[index];
    });
    return seen.size === slots.length && !codes.some(c => result.replace(/\s/g, '').toUpperCase().includes(c))
      ? result : null;
  }};
}

export function polish(original, result) {
  if (/\bmodels?\b/i.test(original)) result = result.replace(/车型|型号/g, '模型');
  if (/\bresidual nets?\b|\bresidual networks?\b/i.test(original)) result = result.replace(/余网|残余网络/g, '残差网络');
  if (/\btrain(?:s|ing|ed)?\b/i.test(original)) result = result.replace(/培训/g, '训练');
  if (/\bexpert/i.test(original)) result = result.replace(/([一二两三四五六七八九十0-9])[位名]专家/g, '$1个专家');
  if (/\btoken/i.test(original)) result = result.replace(/[台名位枚只]词元/g, '个词元');
  if (/\btransformers?\b/i.test(original)) result = result.replace(/变形金刚|变压器|变换器/g, 'Transformer');
  if (/\bself[- ]attention\b/i.test(original)) result = result.replace(/自我关注|自我注意力|自注意力机制/g, '自注意力');
  if (/\brobust/i.test(original)) result = result.replace(/坚固耐用|强健|稳健性/g, x => x.endsWith('性') ? '鲁棒性' : '鲁棒');
  return result.trim().replace(/过度拟合/g, '过拟合').replace(/学习速率/g, '学习率')
    .replace(/批量规范化?|批量归一化/g, '批归一化').replace(/精细调整/g, '微调')
    .replace(/(?<=\d)\s+轮/g, '轮')
    .replace(/(?<=\d)\s*(?=前馈模块|残差块|注意力头)/g, '个')
    .replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han}|[。，、；：])/gu, '')
    .replace(/,(?!\d)\s*(?=[\p{Script=Han}\w])/gu, '，')
    .replace(/(?<=\p{Script=Han}),\s*/gu, '，')
    .replace(/([，。！？]) +/g, '$1');
}

const sentences = new Intl.Segmenter('en', {granularity: 'sentence'});
export function chunks(text) {
  const parts = [];
  for (const {segment} of sentences.segment(text)) {
    let line = segment.trim();
    // Keep formula-heavy passages and very long sentences bounded.
    while (line.length > 460) {
      const head = line.slice(0, 460);
      let at = Math.max(head.lastIndexOf('; '), head.lastIndexOf(', '));
      if (at < 185) at = head.lastIndexOf(' ');
      const end = at > 0 ? at + 1 : 460;
      parts.push(line.slice(0, end).trim());
      line = line.slice(end).trim();
    }
    if (line) parts.push(line);
  }
  return parts;
}
