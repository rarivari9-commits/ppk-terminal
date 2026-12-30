"""Build the optional first screen for the known print of Гонка со Смертью.

Usage: python _server/build_front.py original.html.gz > front.b64
Only import the output into the private front table. The master stays intact.
"""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import sys

MASTER = 'db831fea3d90516cd003d15bd709c5cb509237edfe0a1e852e44dece8d4a268c'


def build(archive):
    if hashlib.sha256(archive).hexdigest() != MASTER:
        raise ValueError('This adapter is specific to one edition')
    source = gzip.decompress(archive).decode('utf-8')
    head = source[:source.index('<script>feedAudio("')]
    licenses = source[source.rindex('</script>') + len('</script>'):source.rindex('</body>')]
    for prefix, retain in [('const imgs=', ('grain', 'wheel')), ('clothSources=', ())]:
        i = head.index(prefix) + len(prefix)
        obj, end = json.JSONDecoder().raw_decode(head, i)
        head = head[:i] + json.dumps({k: obj[k] for k in retain}, separators=(',', ':')) + head[end:]

    # Keep both original paint loops, the entrance, fonts and the decoder.
    # Only move the scene's asset initialization behind the private channel.
    i = head.index("Promise.all([\n ...['grain',...layers")
    j = head.index(']).then(()=>{', i)
    tasks = head[i:j]
    decoder = tasks[tasks.index('.map(async key=>'):tasks.index('}),\n') + 2]
    tasks = tasks.replace("['grain',...layers", "[...layers").replace(
        '...views.slice(1)].map(', "...views.slice(1)].filter(k=>!sceneries[k]).map(")
    deferred = """window.feedScenery=async (images,cloth)=>{
 Object.assign(imgs,images); Object.assign(clothSources,cloth);
 await """ + tasks + """, ...Object.keys(clothSources).map(loadCoat)
 ])
};
Promise.all([ ...['grain','wheel']""" + decoder
    head = head[:i] + deferred + head[j:]
    head = head.replace('  for(const key of Object.keys(clothSources))loadCoat(key);', '')
    head = head.replace("console.warn('Шествие',e)", "parent.postMessage('ppk-edition:failed','*')")
    return gzip.compress((head + licenses).encode('utf-8'), compresslevel=9, mtime=0)


if __name__ == '__main__':
    pack = build(Path(sys.argv[1]).read_bytes())
    print(len(pack), hashlib.sha256(pack).hexdigest(), file=sys.stderr)
    sys.stdout.write(base64.b64encode(pack).decode('ascii'))
