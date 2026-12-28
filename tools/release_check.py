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
allow_json = {'extensions/worlds/tea.json','extensions/spirits/iris.json','mobile/iosApp/Forestime/Assets.xcassets/Contents.json','mobile/iosApp/Forestime/Assets.xcassets/AppIcon.appiconset/Contents.json'}
def fail(code):
    issues[code]+=1

def check_path(name, arch=False):
    if arch and name in ('Forestime.exe','candidate/Forestime.exe','community-web-data/.keep'):return
    path=PurePosixPath(name)
    if not name or path.is_absolute() or path.as_posix()!=name or '\\' in name or ':' in name or '..' in path.parts or sensitive.search(name):
        fail('disallowed path')
    if name.lower().endswith('.json') and name not in allow_json: fail('unexpected data file')

def check_bytes(data):
    # A compact signal set, to be supplemented with human review and platform scanning.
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

def expected_members(variant,names):
    if variant=='应用与源码':return names|{'candidate/Forestime.exe'}
    common={'LICENSE','PRIVACY.md','SECURITY.md','CHANGELOG.md','THIRD_PARTY_NOTICES.md',
            '新手指南.md','licenses/three-LICENSE.txt','licenses/ambience-CREDITS.txt',
            'extensions/README.md','extensions/spirits/iris.json','extensions/worlds/tea.json'}
    if variant=='Windows-绿色分享版':
        return common|{'Forestime.exe','便携模式启动.bat','使用与迁移说明.txt','使用说明.txt',
                       'licenses/webview2-LICENSE.txt','licenses/webview2-NOTICE.txt'}
    return (common|{'双击启动-macOS.command','双击启动-Windows浏览器版.bat','使用与数据迁移说明.txt',
                     'community-web-data/.keep','app/walk/bridge.js','app/server.py','app/server.mjs',
                     'app/index.html','app/style.css','app/app.js'}|
            {'app/walk/'+Path(p).name for p in names if p.startswith(('src/walk/','vendor/three/','assets/ambience/'))})

def archive(file,names,variant):
    with ZipFile(file) as z:
        if z.testzip() or len(z.namelist())!=len(set(z.namelist())):fail('archive integrity')
        members=set();bases=set()
        for entry in z.infolist():
            if entry.is_dir() or (entry.external_attr>>16)&0o170000==0o120000:fail('unexpected link or directory')
            top,_,name=entry.filename.partition('/')
            bases.add(top)
            if top!=file.stem:fail('unexpected package root')
            if name=='community-web-data/.keep' and entry.file_size:fail('profile data present')
            check_path(name,True); members.add(name)
            data=z.read(entry)
            check_bytes(data)
            if name in ('LICENSE','PRIVACY.md','SECURITY.md','THIRD_PARTY_NOTICES.md') and data!=(root/name).read_bytes():fail('notice mismatch')
            if name in ('Forestime.exe','candidate/Forestime.exe') and data!=(root/'release/Forestime.exe').read_bytes():fail('binary mismatch')
            if '应用与源码' in top and name!='candidate/Forestime.exe':
                if name not in names or (root/name).read_bytes()!=data:fail('source mismatch')
        if len(bases)!=1 or not {'LICENSE','THIRD_PARTY_NOTICES.md','PRIVACY.md'}<=members:fail('required notices')
        if members!=expected_members(variant,names):fail('archive contents differ from expected inventory')
    print('Package bytes, SHA-256:',file.stat().st_size,hashlib.sha256(file.read_bytes()).hexdigest())

def main():
    cli=argparse.ArgumentParser()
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
        version=re.search(r'AssemblyFileVersion\("(\d+\.\d+\.\d+)\.0"\)',(root/'src/AssemblyInfo.cs').read_text('utf-8')).group(1)
        for variant in ('Windows-绿色分享版','macOS-离线分享版','应用与源码'):
            p=args.packages/('Forestime-Community-v'+version+'-'+variant+'.zip')
            if not p.is_file():fail('missing desktop package')
            else:archive(p,names,variant)
    if issues:
        print('Review required. Matched contents omitted:',dict(issues),file=sys.stderr);return 1
    print('PASS local release checks');return 0
if __name__=='__main__':sys.exit(main())
