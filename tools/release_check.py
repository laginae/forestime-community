# SPDX-License-Identifier: MPL-2.0
"""Local, read-only release checks. Do not echo matches or any credential contents."""
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import argparse
import collections
import hashlib
import re
import subprocess
import sys
import os
sys.dont_write_bytecode = True
from bundle import STEM, VARIANTS, MAC, binary_files, contents, sources, sha

root = Path(__file__).resolve().parent.parent
manifest = root / 'tools/release-files.txt'
issues = collections.Counter()
sensitive = re.compile(
    r'(?i)(^|/)(?:\.git|\.env[^/]*|\.ssh|\.aws|\.obsidian|\.codex|secrets?|credentials|logs|data|'
    r'community-data|community-web-data|signing|community-signing|node_modules|__pycache__|xcuserdata|'
    r'.*?\.xcuserstate)(?:/|$)|\.(?:log|bak|tmp|dmp|dat|key|pem|pass|jks|pfx|p12|p8|mobileprovision|keystore|'
    r'protected|dpapi|enabled|secret|jsonl|pdb|ipa|idsig|bundle|apk|aab|exe|zip|7z)$')
patterns = {
    'api-token':rb'(?<![\w-])(?:[s]k[-_](?:or-v1-|proj-)?|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|hf_|glpat-)[a-zA-Z0-9_=-]{15,}',
    'private-key':rb'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----\s+[A-Za-z0-9+/=]{20,}',
    'auth-literal':rb'(?i)\b(?:Basic|Bearer)\s+[a-z0-9_+./=-]{15,}',
    'key-assignment':rb'''(?i)\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|refresh[_-]?token|password|private[_-]?key)["']?\s*[:=]\s*@?["'][A-Za-z0-9_.+=/-]{28,}["']''',
    'url-credentials':rb'\bhttps?://[^/\s:@]{1,90}:[^/\s@]{1,150}@',
    'profile-path':rb'(?i)(?:[A-Z]:[\\/]+Users[\\/]+(?!Public\b|Default\b)[^/\\\s<>%]+[\\/]|(?<![\w.-])/(?:Users|home)/[a-z0-9_.-]+/|[\\/]AppData[\\/]Roaming[\\/]\.obsidian)',
    'cloud-credential':rb'\bAQAAANCMnd8BFdERjHoAwE/Cl[A-Za-z0-9+/]{16,}',
    'consumer-email':rb'(?i)[a-z0-9_.+-]{2,}@(qq|gmail|outlook|hotmail|163|126|icloud|yahoo|protonmail)\.com\b',
}
rules = {key:re.compile(value) for key,value in patterns.items()}
allow_json = {'catalog/exercises.json','catalog/cues.json','extensions/worlds/moon.json','extensions/worlds/tea.json','extensions/spirits/iris.json','mobile/iosApp/Forestime/Assets.xcassets/Contents.json','mobile/iosApp/Forestime/Assets.xcassets/AppIcon.appiconset/Contents.json'}
def fail(code):
    issues[code]+=1

def check_path(name, arch=False):
    if arch and name in ('Forestime.exe','Windows/Forestime.exe','community-web-data/.keep'):return
    path=PurePosixPath(name)
    if not name or path.is_absolute() or path.as_posix()!=name or '\\' in name or ':' in name or '..' in path.parts or sensitive.search(name):
        fail('disallowed path')
    if name.lower().endswith('.json') and name not in allow_json: fail('unexpected data file')

# Upstream Microsoft images contain their own CodeView paths. Only skip their
# exact, reviewed binary spans for the PDB-path rule. All other checks still scan all bytes.
public_webview={'Microsoft.Web.WebView2.Core.dll': 'd684f9f3d91fe7c8e210fae55a335533d49822974a59413993a2ce0c10d11a9e', 'Microsoft.Web.WebView2.Wpf.dll': '6daa2406988aace9d65a3fbb92f313253ff305a9d4ec01bd5fd166b0c1c49cfd'}
def check_symbols(data):
    for name,expected in public_webview.items():
        binary=(root/'vendor/webview2'/name).read_bytes()
        if sha(binary)!=expected:
            fail('changed upstream dependency')
            continue
        data=data.replace(binary,b'')
    if re.search(rb'(?i)[A-Z]:[\\/][^\0\r\n]{0,400}\.pdb\x00',data):fail('absolute symbol path')

def check_bytes(data):
    # A compact signal set, to be supplemented with human review and platform scanning.
    if data[:2]==b'MZ':
        check_symbols(data)
    if b'\0' in data: data=data.replace(b'\0',b'')
    for kind,pattern in rules.items():
        if pattern.search(data): fail(kind)

def self_test():
    # Construct synthetic values on the fly so the check can scan its own source.
    for kind,value in [
        ('profile-path',b'C:'+b'\\Users\\Example\\profile'),
        ('profile-path',b'path '+b'/home/'+b'example/doc'),
        ('api-token',b'sk-or-v1-'+b'a'*40),
        ('auth-literal',b'Bearer '+b'A'*30),
        ('key-assignment',b'password="'+b'X'*40+b'"'),
        ('consumer-email',b'example'+b'@gmail.com'),
    ]:
        if not rules[kind].search(value):fail('rule regression')
    if rules['profile-path'].search(b'project/home/milestone/pet'):fail('false positive')

def git(*args,input=None):
    return subprocess.run(['git','--no-optional-locks','-C',str(root),*args],input=input,stdout=subprocess.PIPE,check=True).stdout

def history():
    ids=git('rev-list','--objects','--all','--no-object-names').splitlines()
    raw=git('cat-file','--batch',input=b'\n'.join(ids)+b'\n')
    n=0
    for oid in ids:
        j=raw.index(b'\n',n)
        h,kind,num=raw[n:j].split()
        if h!=oid: raise RuntimeError('Unmatched git object')
        d=raw[j+1:j+1+int(num)]
        n=j+2+int(num)
        if kind==b'tree': continue
        check_bytes(d)
        if kind in (b'commit',b'tag'):
            for mail in re.findall(rb'(?m)^(?:author|committer|tagger) .*? <([^>]+)>',d):
                if not mail.lower().endswith((b'@users.noreply.github.com',b'@example.invalid')):fail('review public commit email')
    # Inspect historical names separately, including deleted files and refs.
    for path in git('log','--format=','--name-only','-z','--all').split(b'\0'):
        if path.strip():
            check_bytes(path)
            if sensitive.search(path.decode('utf-8','replace')):fail('sensitive historical filename')
    check_bytes(git('for-each-ref','--format=%(refname)'))
    print('History objects:',len(ids))

def files():
    names=manifest.read_text(encoding='utf-8-sig').splitlines()
    if not names or names!=sorted(set(names)): fail('manifest order or duplicates')
    if not {'LICENSE','THIRD_PARTY_NOTICES.md','PRIVACY.md','SECURITY.md','tools/release-files.txt','README.md'}<=set(names):fail('missing release notice')
    # Compare the published license and the mobile copy with Mozilla's canonical text.
    for notice in ('LICENSE','mobile/www/COMMUNITY-LICENSE.txt'):
        content=(root/notice).read_bytes().replace(b'\r\n', b'\n')
        if hashlib.sha256(content).hexdigest()!='3f3d9e0024b1921b067d6f7f88deb4a60cbe7a78e76c64e3f1d7fc3b779b9d04':
            fail('MPL 2.0 text mismatch')
    for name in names:
        check_path(name)
        file=root/name
        if not file.is_file() or not file.resolve().is_relative_to(root) or file.resolve()!=file.absolute():
            fail('missing file or link')
            continue
        check_bytes(file.read_bytes())
    print('Source files:',len(names))
    return set(names)

def verify_packages(directory,binaries):
    s=sources()
    bins=binary_files(binaries)
    variants=list(VARIANTS)
    if (directory/(STEM+'-'+MAC+'.zip')).is_file(): variants.append(MAC)
    paths=[directory/(STEM+'-'+v+'.zip') for v in variants]
    expected={p.name for p in paths}|{'SHA256SUMS.txt'}
    if {p.name for p in directory.iterdir()}!=expected or any(p.is_symlink() or not p.is_file() for p in directory.iterdir()):
        fail('unexpected files outside packages')
        return
    if (directory/'SHA256SUMS.txt').read_bytes()!=''.join(sha(p.read_bytes())+'  '+p.name+'\n' for p in sorted(paths)).encode():fail('digest inventory')
    for variant,file in zip(variants,paths):
        if variant==MAC:
            native='Forestime Light Community.app/Contents/'
            required={k:s[k] for k in ('LICENSE','CHANGELOG.md','PRIVACY.md','SECURITY.md','THIRD_PARTY_NOTICES.md')}
            required.update({k:v for k,v in s.items() if k.startswith('mac-light/')})
            required['README.md']=s['mac-light/使用说明.md']
            required.update({native+'Info.plist':s['mac-light/Info.plist'],native+'Resources/ForestimeLight.icns':s['mac-light/ForestimeLight.icns'],
                             native+'MacOS/ForestimeLight':None,native+'_CodeSignature/CodeResources':None})
        else:required=contents(s,bins,variant)
        with ZipFile(file) as z:
            if len(z.infolist())!=len(required) or sum(i.file_size for i in z.infolist())>320*1024*1024:
                fail('unexpected archive size');continue
            if len(set(z.namelist()))!=len(required) or z.testzip():fail('archive integrity')
            actual=set()
            for item in z.infolist():
                first,_,n=item.filename.partition('/')
                if first!=file.stem or item.is_dir() or (item.external_attr>>16)&0o170000!=0o100000:fail('root or file type')
                if n not in required:fail('undeclared package member');continue
                if n!='ForestimeLight.exe':check_path(n,True)
                data=z.read(item)
                check_bytes(data)
                if required[n] is not None and data!=required[n]:fail('payload differs from reviewed sources')
                if n.endswith(('.command','/MacOS/ForestimeLight')) and (item.external_attr>>16)&0o777!=0o755:fail('executable permissions')
                if n.endswith('/MacOS/ForestimeLight') and (data[:8]!=bytes.fromhex('cafebabe00000002') or b'app.forestime.community.light.mac' not in data):fail('Mac identity')
                actual.add(n)
            if actual!=set(required):fail('archive file list')
        print('Reviewed',variant,len(required))

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('--binary-dir',type=Path,default=root/'release')
    cli.add_argument('--history',action='store_true')
    cli.add_argument('--index',action='store_true')
    cli.add_argument('--packages',type=Path)
    args=cli.parse_args()
    self_test()
    names=files()
    if args.index:
        current={p.decode() for p in git('ls-files','-z').split(b'\0') if p}
        if current!=names:fail('git inventory differs from release manifest')
        if git('diff','--name-only','--no-ext-diff') or git('ls-files','--others','--exclude-standard'):fail('unstaged changes')
        for row in git('ls-files','--stage','-z').split(b'\0'):
            if row and not row.startswith((b'100644 ',b'100755 ')):fail('symbolic link or submodule')
    if args.history:history()
    if args.packages:
        verify_packages(args.packages,args.binary_dir)
    if issues:
        print('Review required. Matched contents omitted:',dict(issues),file=sys.stderr);return 1
    print('PASS local release checks');return 0
if __name__=='__main__':sys.exit(main())
