// Local, single-threaded Bergamot inference. Only load these resources after
// the first selection which isn't covered by the built-in glossary.
const base = './vendor/mt/';
async function bytes(file) {
  const response = await fetch(base + file);
  if (!response.ok) throw Error('Missing translation resource: ' + file);
  return response.arrayBuffer();
}

// Emscripten reads the global Module while importing the generated bindings.
// WebView2 uses Bergamot's embedded SIMD kernels in place of Firefox mozIntGemm.
var Module = {};
async function runtime() {
  const wasm = await bytes('bergamot-translator-worker.wasm');
  const kernels = {
    int8_prepare_a: 'int8PrepareAFallback',
    int8_prepare_b: 'int8PrepareBFallback',
    int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
    int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
    int8_prepare_bias: 'int8PrepareBiasFallback',
    int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
    int8_select_columns_of_b: 'int8SelectColumnsOfBFallback'
  };
  return new Promise((resolve, reject) => {
    Module.instantiateWasm = (imports, accept) => {
      imports.wasm_gemm = {};
      for (const [key, method] of Object.entries(kernels)) {
        imports.wasm_gemm[key] = (...args) => Module.asm[method](...args);
      }
      WebAssembly.instantiate(wasm, imports).then(({instance}) => accept(instance)).catch(reject);
      return {};
    };
    Module.onRuntimeInitialized = () => resolve();
    Module.onAbort = () => reject(Error('Translation runtime aborted'));
    importScripts(base + 'bergamot-translator-worker.js');
  });
}

async function aligned(file, alignment = 64) {
  const data = new Int8Array(await bytes(file));
  const memory = new Module.AlignedMemory(data.byteLength, alignment);
  memory.getByteArrayView().set(data);
  return memory;
}

async function initialize() {
  await runtime();
  const service = new Module.BlockingService({cacheSize: 0});
  const weights = await aligned('model.enzh.intgemm.alphas.bin', 256);
  const shortlist = await aligned('lex.50.50.enzh.s2t.bin');
  const vocabs = new Module.AlignedMemoryList();
  vocabs.push_back(await aligned('srcvocab.enzh.spm'));
  vocabs.push_back(await aligned('trgvocab.enzh.spm'));
  const config = `beam-size: 3
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: false
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 64
max-length-factor: 2.5
`;
  const model = new Module.TranslationModel(config, weights, shortlist, vocabs, null);
  return {service, model};
}

function translate({service, model}, text) {
  const input = new Module.VectorString();
  const options = new Module.VectorResponseOptions();
  let responses, response;
  try {
    input.push_back(text);
    options.push_back({alignment: false, html: false, qualityScores: false});
    responses = service.translate(model, input, options);
    response = responses.get(0);
    const result = response.getTranslatedText().trim();
    if (!result) throw Error('Empty translation');
    return result;
  } finally {
    response?.delete();
    responses?.delete();
    options.delete();
    input.delete();
  }
}

let engine;
self.onmessage = async ({data: {text}}) => {
  try {
    engine ??= initialize();
    const result = translate(await engine, text);
    self.postMessage({result});
  } catch (error) {
    self.postMessage({error: String(error)});
  }
};
