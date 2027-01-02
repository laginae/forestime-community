#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Build Forestime Android with a local JDK 17+ and pinned official Android artifacts.
Python standard library only. No system SDK installation, Android studio setup or remote signing.
"""
import argparse, base64, hashlib, io, json, os, re, secrets, shutil, struct, subprocess
import tempfile, urllib.request, zipfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

PROJECT=Path(__file__).resolve().parent
MAIN=PROJECT/'src/main'
G='https://dl.google.com/dl/android/maven2/com/android/tools/'
ARTIFACTS={
 'android.jar':('https://android.googlesource.com/platform/prebuilts/sdk/+/refs/heads/main/35/public/android.jar?format=TEXT','ee568219aa3754977207a8fd849fdbf3a299658dd26dd0907d39ca830587f8aa'),
 'aapt2.jar':(G+'build/aapt2/8.10.1-12782657/aapt2-8.10.1-12782657-windows.jar','c7c27ffee1d79c14bcb211c3b55f2c0449102fd4603c1aae07768b3e4ff460d2'),
 'r8.jar':(G+'r8/8.10.21/r8-8.10.21.jar','bbdf3f6431af895d72a5f4bed6fbdde2b43241ec98b36992c554ce4a6dd7892b'),
 'apksig.jar':(G+'build/apksig/8.10.1/apksig-8.10.1.jar','c070ed1394629d74641aa0906f60b2ffa1ee77e6366a1f93437f59717b1aeb89')
}
def require(ok,msg):
    if not ok:raise SystemExit(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def tools_at(folder,allow_download):
    def ensure(name):
        uri,digest=ARTIFACTS[name]
        target=folder/name
        if target.exists():raw=target.read_bytes()
        else:
            require(allow_download,'Missing '+name+'. Pass --fetch for downloaded, checksum-verified tools.')
            with urllib.request.urlopen(uri,timeout=150) as f:raw=f.read()
            if uri.endswith('format=TEXT'):raw=base64.b64decode(raw)
        require(sha(raw)==digest,'Wrong SHA-256 for '+name)
        if not target.exists():target.write_bytes(raw)
    with ThreadPoolExecutor(4) as pool:list(pool.map(ensure,ARTIFACTS))
    with zipfile.ZipFile(folder/'aapt2.jar') as z:
        aapt=z.read('aapt2.exe')
        target=folder/'aapt2.exe'
        if not target.exists():target.write_bytes(aapt)
        require(target.read_bytes()==aapt,'AAPT2 does not match its verified artifact')
def jdk_at(preference):
    paths=[]
    if preference:paths.append(Path(preference)/'bin')
    if os.getenv('JAVA_HOME'):paths.append(Path(os.environ['JAVA_HOME'])/'bin')
    if shutil.which('javac'):paths.append(Path(shutil.which('javac')).parent)
    top=Path(os.getenv('ProgramFiles','C:/Program Files'))
    paths.extend(sorted(top.glob('JetBrains/*/jbr/bin'),reverse=True))
    paths.extend(sorted(top.glob('Android/Android Studio/jbr/bin')))
    for folder in paths:
        if all((folder/(name+'.exe')).is_file() for name in ('java','javac','keytool')):return folder.resolve()
    raise SystemExit('Set JAVA_HOME or pass --jdk with a JDK 17+ directory.')
def collect_www(path):
    """Reject user/private files and avoid staging any source directory or filesystem link."""
    public=set((PROJECT.parent/'tools/web-assets.txt').read_text(encoding='utf8').splitlines())
    allowed={'.html','.css','.js','.mjs','.png','.webp','.svg','.jpg','.webmanifest','.ogg','.wav','.woff2','.txt'}
    data={}
    for source in sorted(path.rglob('*')):
        if not source.is_file():continue
        rel=source.relative_to(path).as_posix()
        require(rel in public,'Asset is outside the release list: '+rel)
        require(not source.is_symlink() and path in source.resolve().parents and not any(p.startswith('.') or p in ('data','logs','qa','node_modules') for p in source.relative_to(path).parts),'Do not bundle file '+rel)
        require(source.suffix.lower() in allowed and re.fullmatch(r'(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*',rel),'Unknown asset '+rel)
        require(rel!='native-port.js' and (source.suffix!='.txt' or re.search(r'license|credits|notice',source.name,re.I)),'Unexpected asset '+rel)
        b=source.read_bytes()
        if source.suffix in ('.js','.mjs','.css','.html','.txt','.webmanifest'):
            require(not re.search(rb'(?i)sk-(?:or-v1-)?[A-Za-z0-9_-]{18,}|-----BEGIN PRIVATE KEY-----|ghp_[a-zA-Z0-9]{32}|github_pat_',b),'Potential private key in '+rel)
        data['assets/www/'+rel]=b
    require(len(data)==len(public),'Incomplete web asset set')
    digest=hashlib.sha256((PROJECT.parent/'tools/cache.js').read_bytes())
    for name in sorted(public-{'sw.js'}):digest.update(name.encode());digest.update(data['assets/www/'+name])
    require(("const version='"+digest.hexdigest()[:16]).encode() in data['assets/www/sw.js'],'Rebuild the offline cache before packaging.')
    main=data.get('assets/www/index.html',b'')
    require(main.count(b'</head>')==1 and main.find(b'</head>')<main.find(b'<script'),'www/index.html must close head before local scripts.')
    for f in re.findall(r'(?:src|href)="([^"#]+)"',main.decode('utf-8')):
        require('assets/www/'+f.removeprefix('./') in data,'Missing HTML asset '+f)
    data['assets/native-port.js']=(MAIN/'assets/native-port.js').read_bytes()
    require(sum(map(len,data.values()))<=50*1024*1024,'Mobile assets exceed the 50 MiB build budget')
    return data
def pack(work,assets):
    with zipfile.ZipFile(work/'resources.apk') as source:
        entries={i.filename:source.read(i) for i in source.infolist()}
    entries.update(assets)
    entries['classes.dex']=(work/'classes.dex').read_bytes()
    with zipfile.ZipFile(work/'unsigned.apk','w') as apk:
        for k,v in entries.items():
            info=zipfile.ZipInfo(k,(2026,1,1,0,0,0))
            if k.endswith(('.arsc','.png','.webp','.wav','.ogg','.jpg')):
                n=(-(apk.fp.tell()+30+len(k.encode('utf-8'))))%4
                if n:info.extra=struct.pack('<HH',0xFEE1,n)+bytes(n)
            else:info.compress_type=zipfile.ZIP_DEFLATED
            apk.writestr(info,v)
def verify(apk_path,assets):
    blob=apk_path.read_bytes()
    with zipfile.ZipFile(apk_path) as z:
        require(z.testzip() is None,'APK CRC failure')
        require(len(z.infolist())==len(set(z.namelist())),'Duplicate path in APK')
        require(z.read('classes.dex').startswith(b'dex\n'),'Missing DEX')
        for i in z.infolist():
            if i.compress_type!=zipfile.ZIP_STORED:continue
            a,b=struct.unpack_from('<HH',blob,i.header_offset+26)
            require((i.header_offset+30+a+b)%4==0,'Unaligned file '+i.filename)
        require(z.getinfo('resources.arsc').compress_type==zipfile.ZIP_STORED,'resources.arsc is compressed')
        require(set(n for n in z.namelist() if n.startswith('assets/'))==set(assets),'Unexpected asset')
        require(all(z.read(k)==v for k,v in assets.items()),'Wrong web bundle')
    return sha(blob)
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--tools',type=Path,required=True)
    p.add_argument('--work',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--www',type=Path,default=PROJECT.parent/'www')
    p.add_argument('--jdk',type=Path)
    identity=p.add_mutually_exclusive_group()
    identity.add_argument('--temporary',action='store_true',help='One-off developer testing only; not for updates.')
    identity.add_argument('--release-keystore',type=Path,help='External PKCS#12. Requires --cert-sha256 and FORESTIME_COMMUNITY_RELEASE_PASSWORD.')
    p.add_argument('--key-alias',default='forestime')
    p.add_argument('--cert-sha256',help='Expected SHA-256 of the signer certificate in hex, optional colons.')
    p.add_argument('--previous-apk',type=Path,help='Verify prior v2/v3 APK, same package and signer, strictly newer version.')
    p.add_argument('--fetch',action='store_true')
    args=p.parse_args()
    sdk=args.tools.resolve(); work=args.work.resolve(); out=args.out.resolve(); www=args.www.resolve()
    require(out.suffix=='.apk' and www.is_dir(),'Choose a .apk file and a valid www directory.')
    expected=re.sub(':','',args.cert_sha256 or '').lower()
    require(args.cert_sha256 is None or re.fullmatch('[0-9a-f]{64}',expected),'Invalid certificate fingerprint.')
    previous=args.previous_apk.resolve() if args.previous_apk else None
    if previous:
        require(previous.is_file() and previous!=out,'Keep the previous APK separate.')
    if previous or expected:
        require(args.release_keystore,'An update requires an explicit signing identity.')
    require(args.release_keystore or args.temporary,'Choose an external identity or --temporary for a one-off test build.')
    if args.release_keystore:
        require(expected and os.environ.get('FORESTIME_COMMUNITY_RELEASE_PASSWORD'),'Missing release password or certificate fingerprint.')
        require(bool(args.key_alias.strip()),'Select an existing release alias.')
    for f in (sdk,work,out.parent):
        require(f!=www and www not in f.parents,'Do not write build material into www.')
        f.mkdir(parents=True,exist_ok=True)
    assets=collect_www(www)
    tools_at(sdk,args.fetch)
    jdk=jdk_at(args.jdk)
    transient=secrets.token_urlsafe(32) if args.temporary else None
    if args.release_keystore:
        key_path=args.release_keystore.resolve()
        require(key_path.is_file() and PROJECT.parent not in key_path.parents and www not in key_path.parents
                and all(f not in key_path.parents for f in (sdk,work,out.parent)),
                'Select a PKCS#12 outside the source, build and public output folders.')
    def run(*command,secure=False,capture=False):
        env=os.environ.copy()
        secret=env.pop('FORESTIME_COMMUNITY_RELEASE_PASSWORD',None)
        env.pop('FORESTIME_COMMUNITY_SIGN_PASSWORD',None)
        if secure:env['FORESTIME_COMMUNITY_SIGN_PASSWORD']=secret if args.release_keystore else transient
        return subprocess.run([str(s) for s in command],env=env,check=True,stdout=subprocess.PIPE if capture else None).stdout
    with tempfile.TemporaryDirectory(prefix='build-',dir=work) as scratch:
        wd=Path(scratch).resolve()
        require(wd.parent==work,'Unexpected work directory')
        if args.temporary:
            key_path=wd/'temporary.p12'
            run(jdk/'keytool.exe','-genkeypair','-alias',args.key_alias,'-keyalg','RSA','-keysize','3072',
                '-validity','30','-dname','CN=Temporary Build','-keystore',key_path,'-storetype','PKCS12',
                '-storepass:env','FORESTIME_COMMUNITY_SIGN_PASSWORD','-noprompt',secure=True)
        gen=wd/'gen';classes=wd/'classes';tool=wd/'tool'
        for f in (gen,classes,tool):f.mkdir()
        aapt=sdk/'aapt2.exe';android=sdk/'android.jar'
        run(aapt,'compile','--dir',MAIN/'res','-o',wd/'res.zip')
        run(aapt,'link','-o',wd/'resources.apk','-I',android,'--manifest',MAIN/'AndroidManifest.xml','--java',gen,wd/'res.zip')
        run(jdk/'javac.exe','-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-classpath',android,
            '-d',classes,*sorted((MAIN/'java').rglob('*.java')),*sorted(gen.rglob('*.java')))
        run(jdk/'java.exe','-cp',sdk/'r8.jar','com.android.tools.r8.D8','--lib',android,'--release','--min-api','26',
            '--output',wd,*sorted(classes.rglob('*.class')))
        pack(wd,assets)
        run(jdk/'javac.exe','-encoding','UTF-8','-cp',sdk/'apksig.jar','-d',tool,PROJECT/'tooling/SignPackage.java')
        signed=wd/'signed.apk'
        identity=run(jdk/'java.exe','-cp',os.pathsep.join([str(tool),str(sdk/'apksig.jar')]),'SignPackage',
            wd/'unsigned.apk',signed,key_path,args.key_alias,expected or '-',previous or '-',secure=True,capture=True).decode('ascii').strip()
        require(re.fullmatch('[0-9a-f]{64}',identity),'Unexpected signer verification output.')
        digest=verify(signed,assets)
        badging=run(aapt,'dump','badging',signed,capture=True).decode('utf-8','replace')
        require("package: name='cn.forestime.community.mobile'" in badging and "launchable-activity: name='cn.forestime.community.mobile.MainActivity'" in badging,'Bad app manifest')
        permitted={'android.permission.'+name for name in ('POST_NOTIFICATIONS','SCHEDULE_EXACT_ALARM','RECEIVE_BOOT_COMPLETED')}
        require(set(re.findall(r"uses-permission[^:]*: name='([^']+)'",badging))==permitted,'Unexpected permissions')
        version=int(re.search(r"versionCode='(\d+)'",badging)[1])
        if previous:
            prior=run(aapt,'dump','badging',previous,capture=True).decode('utf-8','replace')
            matched=re.search(r"package: name='cn\.forestime\.community\.mobile' versionCode='(\d+)'",prior)
            require(matched and int(matched[1])<version,'Previous package or version mismatch.')
        with tempfile.NamedTemporaryFile(dir=out.parent,delete=False) as staged:
            tmp=Path(staged.name)
        try:
            shutil.copyfile(signed,tmp)
            require(sha(tmp.read_bytes())==digest,'Staging copy checksum failed')
            os.replace(tmp,out)
        finally:tmp.unlink(missing_ok=True)
        require(sha(out.read_bytes())==digest,'Output copy checksum failed')
        (work/'badging.txt').write_text(badging,encoding='utf-8')
        (work/'verified.json').write_text(json.dumps({
            "apk":out.name,"sha256":digest,"size":out.stat().st_size,"api":[26,35],"verifiedSchemes":[2,3],
            "signerSHA256":identity,"signingMode":"external" if args.release_keystore else "temporary",
            "versionCode":version,"sameSignerAsPrevious":True if previous else None,
            "aligned":True,"deviceTested":False,"artifacts":{k:v[1] for k,v in ARTIFACTS.items()},
            "assets":{k:sha(v) for k,v in assets.items()}},indent=2),encoding='utf-8')
        print('APK verified using Android apksig v2 + v3, API 26+', 'same signing certificate' if previous else '')
        print('APK',out.name,'bytes',out.stat().st_size,'SHA256',digest,'assets',len(assets))
if __name__=='__main__':main()
