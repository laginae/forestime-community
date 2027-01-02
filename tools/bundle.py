# SPDX-License-Identifier: MPL-2.0
"""Build deterministic Forestime Community archives from a reviewed inventory only."""
import argparse
import hashlib
import os
from pathlib import Path
import stat
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent.parent
STEM = 'Forestime-Community-v2.0.0'
VARIANTS = ['Windows', 'desktop-web', 'mobile-web', 'source', 'Windows-with-source']
NOTICES = ['LICENSE', 'PRIVACY.md', 'SECURITY.md', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.md']
MAC = 'macOS-Light-experimental'
WEB = 'web-share/app/'

def require(ok, message):
    if not ok:
        raise ValueError(message)

def regular(p):
    return p.is_file() and p.resolve() == p.absolute() and not (getattr(p.lstat(),'st_file_attributes',0)&1024)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def sources():
    names=(ROOT/'tools/release-files.txt').read_text('utf-8-sig').splitlines()
    require(names == sorted(set(names)) and 'tools/release-files.txt' in names,'Invalid source inventory')
    for name in names:
        file=ROOT/name
        require(file.resolve().is_relative_to(ROOT) and regular(file),'Unexpected source or link')
    return {name:(ROOT/name).read_bytes() for name in names}

def binary_files(folder):
    files={}
    for exe in ['Forestime.exe','ForestimeLight.exe']:
        path=folder/exe
        require(regular(path),'Missing or linked Windows application')
        files[exe]=path.read_bytes()
        require(files[exe][:2]==b'MZ' and '2.0.0\0'.encode('utf-16le') in files[exe]
                and '2.0.0-rc'.encode('utf-16le') not in files[exe], 'Wrong Windows version')
    require(files['ForestimeLight.exe'] in files['Forestime.exe'],'Embedded Light differs')
    return files

def launchers():
    # Probe real runtimes before starting a single server. A server error must not trigger a second launch.
    mac = """#!/bin/sh
set -eu
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' >/dev/null 2>&1; then
    exec node app/server.mjs
fi
py=$(command -v python3 || true)
if [ -n "$py" ] && { [ "$py" != /usr/bin/python3 ] || /usr/bin/xcode-select -p >/dev/null 2>&1; } &&
    "$py" -I -c 'import sys; sys.exit(sys.version_info < (3, 10))' >/dev/null 2>&1; then
    exec "$py" -I app/server.py
fi
echo 'Install Node.js 20+ or Python 3.10+ to start Forestime Community.'
echo '请先安装 Node.js 20 或 Python 3.10 以上版本。'
exit 1
"""
    win = r"""@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
for /f "delims=" %%R in ('%SystemRoot%\System32\where.exe $PATH:node.exe 2^>nul ^| %SystemRoot%\System32\findstr.exe /i /v /l /c:"\WindowsApps"') do (
    "%%R" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>&1
    if not errorlevel 1 (
        set "runtime=%%R"
        goto node
    )
)
for /f "delims=" %%R in ('%SystemRoot%\System32\where.exe $PATH:python.exe 2^>nul ^| %SystemRoot%\System32\findstr.exe /i /v /l /c:"\WindowsApps"') do (
    "%%R" -I -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
    if not errorlevel 1 (
        set "runtime=%%R"
        goto python
    )
)
echo Install Node.js 20+ or Python 3.10+ to start Forestime Community.
pause
exit /b 1
:node
"%runtime%" app\server.mjs
exit /b %errorlevel%
:python
"%runtime%" -I app\server.py
exit /b %errorlevel%
"""
    return {'双击启动-macOS.command':mac.encode(), '双击启动-Windows浏览器版.bat':win.replace('\n','\r\n').encode('ascii')}

def contents(s,binset,variant):
    exe=binset['Forestime.exe']
    if variant=='source':return dict(s)
    if variant=='Windows-with-source':return dict(s,**{'Windows/Forestime.exe':exe})
    if variant=='mobile-web':
        files={k[11:]:v for k,v in s.items() if k.startswith('mobile/www/')}
        require(sorted(files)==sorted(s['mobile/tools/web-assets.txt'].decode('utf-8-sig').splitlines()),'Mobile inventory mismatch')
        mobile={'forestime-community/'+n:b for n,b in files.items()}
        mobile['README.md']=s['mobile/README.md'].split(b'## Local development',1)[0].rstrip()+b'\n'
        return mobile
    entries={k:s[k] for k in NOTICES+['新手指南.md']}
    for k,v in s.items():
        if k.startswith('extensions/'):entries[k]=v
    entries['licenses/three-LICENSE.txt']=s['vendor/three/LICENSE']
    entries['licenses/ambience-CREDITS.txt']=s['assets/ambience/CREDITS.txt']
    if variant=='Windows':
        entries.update(binset)
        entries['使用说明.txt']=s['使用说明.txt']
        entries['森时柔光使用说明.md']=s['display/森时柔光使用说明.md']
        entries['便携模式启动.bat']=b'@echo off\r\nstart "" "%~dp0Forestime.exe" --data-dir "%~dp0community-data"\r\n'
        for k in ('LICENSE','NOTICE'):
            entries['licenses/webview2-'+k+'.txt']=s['vendor/webview2/'+k+'.txt']
        return entries
    require(variant=='desktop-web','Unsupported target')
    entries['community-web-data/.keep']=b''
    entries.update(launchers())
    entries['使用与数据迁移说明.txt']=s['web-share/README.md']
    for f in ('server.py','server.mjs','index.html','app.js','style.css'):entries['app/'+f]=s[WEB+f]
    entries['app/walk/bridge.js']=s[WEB+'walk-bridge.js']
    for k,v in s.items():
        if k.startswith(('src/walk/','vendor/three/','assets/ambience/')):
            if k=='src/walk/index.html':
                script=b'<script type="module" src="walk.js"></script>'
                require(v.count(script)==1,'Walk entry changed')
                v=v.replace(script,b'<script src="bridge.js"></script>\n  '+script)
                v=v.replace(b'<head>',b'<head>\n  <meta name="forestime-profile" content="COMMUNITY_PROFILE_ID">',1)
            name='app/walk/'+Path(k).name
            require(name not in entries,'Resource collision')
            entries[name]=v
    return entries

def mac_contents(s,app):
    # An independently built Community bundle is the only allowed extra input.
    import plistlib,struct
    parts=['Info.plist','MacOS/ForestimeLight','Resources/ForestimeLight.icns','_CodeSignature/CodeResources']
    files={k:app/'Contents'/k for k in parts}
    require(all(regular(p) for p in files.values()),'Unexpected bundle')
    binary=files['MacOS/ForestimeLight'].read_bytes()
    require(struct.unpack_from('>II',binary)==(0xcafebabe,2) and
            {struct.unpack_from('>I',binary,k)[0] for k in (8,28)}=={0x1000007,0x100000c},'Expected two CPU slices')
    info=files['Info.plist'].read_bytes()
    require(info==s['mac-light/Info.plist'] and plistlib.loads(info)['CFBundleIdentifier']=='app.forestime.community.light.mac','Unexpected bundle ID')
    require(files['Resources/ForestimeLight.icns'].read_bytes()==s['mac-light/ForestimeLight.icns'],'Wrong icon')
    entries={k:s[k] for k in NOTICES}
    entries['README.md']=s['mac-light/使用说明.md']
    entries.update({'Forestime Light Community.app/Contents/'+k:p.read_bytes() for k,p in files.items()})
    entries.update({k:v for k,v in s.items() if k.startswith('mac-light/')})
    return entries

def pack(output,variant,entries):
    name=STEM+'-'+variant
    dest=output/(name+'.zip')
    with zipfile.ZipFile(dest,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for rel,raw in sorted(entries.items()):
            f=zipfile.ZipInfo(name+'/'+rel,date_time=(2026,1,1,0,0,0))
            executable=rel.endswith(('.command','/MacOS/ForestimeLight')) or rel=='app/server.py'
            f.external_attr=(stat.S_IFREG|(0o755 if executable else 0o644))<<16
            f.create_system=3
            z.writestr(f,raw,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    print('Built',dest.name,len(entries))
    return dest

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--binary-dir',type=Path,default=ROOT/'release')
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--mac-app',type=Path,help='Optional verified universal Community Light bundle')
    args=ap.parse_args()
    require(not args.out.exists() and not args.out.resolve().is_relative_to(ROOT),'Choose a new directory outside the source tree')
    verify=[sys.executable,'-B',str(ROOT/'tools/release_check.py')]
    subprocess.run(verify,check=True)
    s=sources();bins=binary_files(args.binary_dir)
    args.out.mkdir(parents=True)
    dest=[pack(args.out,v,contents(s,bins,v)) for v in VARIANTS]
    if args.mac_app:dest.append(pack(args.out,MAC,mac_contents(s,args.mac_app)))
    (args.out/'SHA256SUMS.txt').write_bytes(''.join(sha(f.read_bytes())+'  '+f.name+'\n' for f in sorted(dest)).encode())
    subprocess.run(verify+['--packages',str(args.out),'--binary-dir',str(args.binary_dir)],check=True)

if __name__=='__main__':
    main()
