const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const modelos = path.join(__dirname, '../docs/modelos');
const ler = ficheiro => fs.readFileSync(path.join(modelos, ficheiro));
const manifesto = JSON.parse(ler('protagonista-manifesto.json'));
const build = createHash('sha256');
const recursos = new Map();
const nomes = [
  'capoeira-luanda.bin', 'foice-golpe-luanda.bin', 'golpe-luanda.bin',
  'morte-luanda.bin', 'pegas-luanda.json', 'protagonista-luanda.bin'
];
assert.deepEqual(Object.keys(manifesto.recursos).sort(), nomes);

for (const nome of nomes) {
  const {ficheiro, sha256} = manifesto.recursos[nome];
  const dados = ler('protagonista-versoes/' + ficheiro);
  const digest = createHash('sha256').update(dados).digest('hex');
  assert.equal(sha256, digest, nome);
  assert.equal(ficheiro, nome.replace(/\.(bin|json)$/, '.' + digest.slice(0, 16) + '.$1'));
  build.update(Buffer.from(digest, 'hex'));
  recursos.set(nome, dados);
}
assert.equal(manifesto.build, build.digest('hex').slice(0, 16));

const principal = recursos.get('protagonista-luanda.bin');
const anterior = ler('protagonista-luanda.bin');
const vertices = principal.readUInt32LE(0);
const indices = principal.readUInt32LE(4);
const amostras = principal.readUInt32LE(8);
const fimUV = 12 + vertices * 8;
const inicioIndices = fimUV + 14 * amostras * vertices * 6;
assert.equal(principal.length, inicioIndices + indices * 2);
assert(principal.subarray(0, fimUV).equals(anterior.subarray(0, fimUV)), 'atlas e formato');
assert(principal.subarray(inicioIndices).equals(anterior.subarray(inicioIndices)), 'índices da malha');

const pegas = JSON.parse(recursos.get('pegas-luanda.json'));
assert.equal(pegas.length, 14 * amostras);
assert(pegas.every(pega => pega.length === 3 && pega.every(Number.isFinite)));
const ancoras = Object.values(JSON.parse(ler('acessorios-luanda.json'))).flat();
assert(ancoras.every(indice => Number.isInteger(indice) && indice >= 0 && indice < vertices));
assert.equal(ler('vestuario-luanda.bin').length, vertices * 2);

for (const nome of nomes.slice(0, 4)) {
  const ficheiro = recursos.get(nome);
  assert.equal(ficheiro.readUInt32LE(0), vertices, nome);
  const quadros = ficheiro.readUInt32LE(4);
  const duracao = ficheiro.readFloatLE(8);
  assert(quadros >= 2 && Number.isFinite(duracao) && duracao > 0, nome);
  assert.equal(ficheiro.length, 12 + quadros * vertices * 6, nome);
  assert.equal(quadros, ler(nome).readUInt32LE(4), nome + ' quadros');
  assert.equal(duracao, ler(nome).readFloatLE(8), nome + ' duração');
}
console.log('Build', manifesto.build, 'validado: 14 clips base, quatro gestos, atlas, acessórios e hashes.');
