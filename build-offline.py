"""Refresh HTML fallback copy and create offline pages from content.json. Python 3 only."""
import argparse
import base64
import html
import json
import re
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--out', default='_offline', help='Directory for standalone HTML files')
parser.add_argument('--refresh-defaults', action='store_true', help='Also refresh index.html and demo.html fallback copy')
args = parser.parse_args()
root = Path(__file__).resolve().parent
content = json.loads((root / 'content.json').read_text())
if content.get('configVersion') != 1 or [s['id'] for s in content['spots']] != ['1', '2', '3'] or len(content['artworkNames']) != 9 or len(content['artworkTracks']) != 9:
    raise SystemExit('Invalid configuration version, station IDs or artwork array length')

def value(path):
    result = content
    for key in path.split('.'):
        result = result[key]
    return html.escape(str(result), quote=True)

def refresh(page, demo):
    title = content['page']['demoTitle' if demo else 'title']
    page = re.sub(r'<title>.*?</title>', lambda m: '<title>' + html.escape(title) + '</title>', page, flags=re.S)
    page = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m[1] + value('page.description') + m[2], page)
    page = re.sub(r'(<[^>]+data-copy="([^"]+)"[^>]*>).*?(</[^>]+>)', lambda m: m[1] + value(m[2]) + m[3], page, flags=re.S)
    for attr in ['aria-label', 'alt']:
        page = re.sub(r'data-copy-' + attr + r'="([^"]+)"(?: ' + attr + r'="[^"]*")?', lambda m: 'data-copy-' + attr + '="' + m[1] + '" ' + attr + '="' + value(m[1]) + '"', page)
    payload = json.dumps(content, ensure_ascii=False).replace('<', '\\u003c')
    return re.sub(r'(<script id="content" type="application/json">).*?(</script>)', lambda m: m[1] + payload + m[2], page, flags=re.S)

pages = {name: refresh((root / name).read_text(), name == 'demo.html') for name in ['index.html', 'demo.html']}
if args.refresh_defaults:
    for name, page in pages.items():
        (root / name).write_text(page)
output = Path(args.out).resolve()
output.mkdir(parents=True, exist_ok=True)
image = base64.b64encode((root / 'postcard.png').read_bytes()).decode()
for name, page in pages.items():
    page = page.replace('<body', '<body data-content-inline="true"', 1)
    page = re.sub(r'src="postcard\.png(?:\?[^"]*)?"', 'src="data:image/png;base64,' + image + '"', page)
    for stylesheet in ['tokens.css', 'style.css']:
        page = re.sub(r'<link rel="stylesheet" href="' + re.escape(stylesheet) + r'(?:\?[^"]*)?">', lambda _: '<style>' + (root / stylesheet).read_text() + '</style>', page)
    for script in ['content-loader.js', 'artwork.js', 'layout.js', 'counter-client.js', 'memento.js', 'motion.js', 'app.js']:
        code = (root / script).read_text().replace('</script', '<\\/script')
        page = re.sub(r'<script src="' + re.escape(script) + r'(?:\?[^"]*)?"></script>', lambda _: '<script>' + code + '</script>', page)
    (output / name).write_text(page)
print('Created offline index.html and demo.html from content.json')
