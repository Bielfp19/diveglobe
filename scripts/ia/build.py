"""Prepara en public/ia el modelo que reconoce animales: BioCLIP 2 (MIT) a 4 bits y en trozos, y lo que espera ver de cada especie de la web.

  pip install -r scripts/ia/requirements.txt
  python scripts/ia/build.py [carpeta de trabajo, por defecto data/cache/ia]

Baja 1,2 GB del modelo y lee 4,4 GB de vectores quedándose solo con las especies de public/data/species.json. Necesita unos 6 GB de memoria.
"""
import glob, hashlib, json, os, sys, urllib.request
import numpy as np, onnx
from onnx import numpy_helper as nh
from onnx.external_data_helper import set_external_data
from onnxruntime.quantization.matmul_nbits_quantizer import DefaultWeightOnlyQuantConfig, MatMulNBitsQuantizer

VERSION = 'bioclip2-q4-1'  # cambiarla obliga a los navegadores a bajarlo otra vez
SRC = 'https://huggingface.co/LocalNaturalist/bioclip2-onnx-fp32-with-inat-embeddings/resolve/aa27fbc25eff1aca7cf210f1fdfba0df8f50873d/'
SHA = 'b64acb14f867d54770a9adbbaa763c0fc7499d627768f08225d645f5a3c596c1'
OUT, WORK, DIM, PIECE = 'public/ia', sys.argv[1] if len(sys.argv) > 1 else 'data/cache/ia', 768, 18e6


def get(name, span=None):
    r = urllib.request.Request(SRC + name, headers={'User-Agent': 'model-build/1.0', **({'Range': f'bytes={span[0]}-{span[1]}'} if span else {})})
    return urllib.request.urlopen(r, timeout=120)


def model():
    path = f'{WORK}/fp32.onnx'
    if not os.path.exists(path):
        with get('bioclip2_visual.onnx') as r, open(path + '.part', 'wb') as f:
            while b := r.read(1 << 22): f.write(b)
        os.replace(path + '.part', path)
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while b := f.read(1 << 24): h.update(b)
    assert h.hexdigest() == SHA, 'el modelo bajado no es el esperado'
    return onnx.load(path)


def fold(m):
    """La atención guarda sus tres matrices juntas y las parte al vuelo: se separan aquí para que también se compriman."""
    g, w, again = m.graph, {i.name: i for i in m.graph.initializer}, True
    while again:
        again = False
        for n in list(g.node):
            if n.op_type not in ('Split', 'Transpose') or n.input[0] not in w: continue
            a, at = nh.to_array(w[n.input[0]]), {x.name: onnx.helper.get_attribute_value(x) for x in n.attribute}
            if n.op_type == 'Transpose': parts = [a.transpose(at.get('perm'))]
            else:
                ax = at.get('axis', 0)
                size = nh.to_array(w[n.input[1]]) if len(n.input) > 1 and n.input[1] else [a.shape[ax] // len(n.output)] * len(n.output)
                parts = np.split(a, np.cumsum(size)[:-1], axis=ax)
            for o, x in zip(n.output, parts): g.initializer.append(nh.from_array(np.ascontiguousarray(x), o)); w[o] = g.initializer[-1]
            g.node.remove(n); again = True
    used = {i for n in g.node for i in n.input} | {o.name for o in g.output}
    for i in list(g.initializer):
        if i.name not in used: g.initializer.remove(i)
    return m


def split(m):
    """Los pesos van aparte, en trozos de unos 18 MB: se bajan y se guardan de uno en uno."""
    k, at, f = 0, 0, open(f'{OUT}/w00.bin', 'wb')
    for t in m.graph.initializer:
        if not t.HasField('raw_data') or len(t.raw_data) < 1024: continue
        b = t.raw_data
        if at and at + len(b) > PIECE: f.close(); k += 1; at = 0; f = open(f'{OUT}/w{k:02d}.bin', 'wb')
        pad = -at % 64; f.write(b'\0' * pad); at += pad
        set_external_data(t, location=f'w{k:02d}.bin', offset=at, length=len(b)); f.write(b); at += len(b)
        t.ClearField('raw_data'); t.data_location = onnx.TensorProto.EXTERNAL
    f.close(); open(f'{OUT}/model.onnx', 'wb').write(m.SerializeToString())


def species():
    path = f'{WORK}/especies-int8.npz'
    if not os.path.exists(path):
        want, name = {int(k) for k in json.load(open('public/data/species.json', encoding='utf8'))}, 'inaturalist_taxonomy_embeddings.safetensors'
        size = int.from_bytes(get(name, (0, 7)).read(), 'little'); head = json.loads(get(name, (8, 7 + size)).read())
        mat = next(v for v in head.values() if v.get('shape', [0])[-1] == DIM); row = next(v for k, v in head.items() if k != '__metadata__' and v is not mat)
        ids = np.frombuffer(get(name, tuple(8 + size + x - i for i, x in enumerate(row['data_offsets']))).read(), '<u4'); keep, rows, step = np.array([int(i) in want for i in ids]), [], DIM * 4
        with get(name, tuple(8 + size + x - i for i, x in enumerate(mat['data_offsets']))) as r:
            for a in range(0, len(ids), 4096):
                n = min(4096, len(ids) - a); b = bytearray()
                while len(b) < n * step:
                    c = r.read(n * step - len(b)); assert c, 'descarga cortada'; b += c
                rows.append(np.frombuffer(bytes(b), '<f4').reshape(n, DIM)[keep[a:a + n]])
        v = np.concatenate(rows); np.savez(path, ids=ids[keep], v=np.round(v / np.abs(v).max(1, keepdims=True) * 127).astype('i1'))
    z = np.load(path); ids = z['ids'].astype('<i4')
    open(f'{OUT}/species.bin', 'wb').write(np.array([len(ids)], '<i4').tobytes() + ids.tobytes() + z['v'].astype('i1').tobytes()); print(len(ids), 'especies')


os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
for f in glob.glob(f'{OUT}/*'): os.remove(f)
q = MatMulNBitsQuantizer(fold(model()), algo_config=DefaultWeightOnlyQuantConfig(block_size=32, is_symmetric=True, accuracy_level=4, bits=4)); q.process(); split(q.model.model); species()
files = ['model.onnx', *sorted(os.path.basename(f) for f in glob.glob(f'{OUT}/w*.bin')), 'species.bin']
json.dump({'v': VERSION, 'files': [[f, os.path.getsize(f'{OUT}/{f}')] for f in files]}, open(f'{OUT}/index.json', 'w')); print(sum(os.path.getsize(f'{OUT}/{f}') for f in files) // 10**6, 'MB')
