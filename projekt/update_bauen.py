"""Packt die Oberfläche (app/src/main/assets) in ../justwork.update und unterschreibt sie mit dem Schlüssel der APK."""
import base64, io, os, re, subprocess, zipfile
from pathlib import Path
from tempfile import TemporaryDirectory

P = Path(__file__).resolve().parent
A = P / 'app/src/main/assets'
K = Path('C:/AndroidTools/JustShift-Schluessel')
ZIEL = Path(os.environ.get('JW_ZIEL', P.parent / 'justwork.update'))

html = (A / 'index.html').read_text('utf-8')
version, nativ = (re.search(f'<meta name="{n}" content="([0-9.]+)">', html)[1] for n in ('app-version', 'app-native'))
b = io.BytesIO()
with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(A.rglob('*')):
        if f.is_file():
            n = f.relative_to(A).as_posix()
            assert re.fullmatch(r'[a-z]+\.(html|js)|img/[a-z-]+\.webp', n), f'Dateiname nicht erlaubt: {n}'
            z.writestr(zipfile.ZipInfo(n), f.read_bytes(), zipfile.ZIP_DEFLATED)
roh = b.getvalue()

e = dict(z.split('=', 1) for z in (K / 'keystore.properties').read_text().split() if '=' in z)
pem = subprocess.run(['openssl', 'pkcs12', '-in', str(K / e['storeFile']), '-nocerts', '-nodes', '-passin', 'env:JWP'], env={**os.environ, 'JWP': e['storePassword']}, capture_output=True, check=True).stdout
with TemporaryDirectory() as t:
    (Path(t) / 'k').write_bytes(pem)
    sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', str(Path(t) / 'k')], input=roh, capture_output=True, check=True).stdout
ZIEL.write_bytes(base64.b64encode(sig) + b'\n' + roh)
print(f'Version {version} (Android-Teil {nativ}), {len(roh) // 1024} KB, unterschrieben: {ZIEL.name}')
