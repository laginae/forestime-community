#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Build Forestime Community for Android with a local JDK 17+ and pinned official Android artifacts.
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
    assets=set('app-icon.png app.webmanifest art.js backup.js bell.wav engine.js fflate-LICENSE.txt fflate.min.js index.html main.js pine.svg retreat.js style.css sw.js three-LICENSE.txt COMMUNITY-LICENSE.txt THIRD-PARTY-NOTICES.txt notices.js'.split())
    allowed={'.html','.css','.js','.mjs','.png','.webp','.svg','.jpg','.webmanifest','.ogg','.wav','.woff2','.txt'}
    data={}
    for source in sorted(path.rglob('*')):
        if not source.is_file():continue
        rel=source.relative_to(path).as_posix()
        require(rel in assets,'Unreviewed asset '+rel)
        require(not source.is_symlink() and path in source.resolve().parents and not any(p.startswith('.') or p in ('data','logs','qa','node_modules') for p in source.relative_to(path).parts),'Do not bundle file '+rel)
        require(source.suffix.lower() in allowed and re.fullmatch(r'(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*',rel),'Unknown asset '+rel)
        require(rel!='native-port.js' and (source.suffix!='.txt' or re.search(r'license|credits|notice',source.name,re.I)),'Unexpected asset '+rel)
        b=source.read_bytes()
        if source.suffix in ('.js','.mjs','.css','.html','.txt','.webmanifest'):
            require(not re.search(rb'(?i)sk-(?:or-v1-)?[A-Za-z0-9_-]{18,}|-{5}BEGIN PRIVATE KEY-{5}|ghp_[a-zA-Z0-9]{32}|github[_]pat[_]',b),'Potential private key in '+rel)
        data['assets/www/'+rel]=b
    require(set(data)=={'assets/www/'+name for name in assets},'Incomplete asset directory')
    for doc,name in [('LICENSE','COMMUNITY-LICENSE.txt'),('THIRD_PARTY_NOTICES.md','THIRD-PARTY-NOTICES.txt')]:
        require((PROJECT.parents[1]/doc).read_bytes().replace(b'\r\n',b'\n')==data['assets/www/'+name].replace(b'\r\n',b'\n'),'Rebuild legal notices first')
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
    p.add_argument('--work',type=Path)
    p.add_argument('--out',type=Path)
    p.add_argument('--verify',type=Path,help='Check an existing APK without accessing any signing files')
    p.add_argument('--www',type=Path,default=PROJECT.parent/'www')
    p.add_argument('--jdk',type=Path)
    p.add_argument('--fetch',action='store_true')
    args=p.parse_args()
    if args.verify:
        require(args.verify.is_file() and not args.work and not args.out,'Pass --verify with an existing APK and no signing or output arguments.')
        sdk=args.tools.resolve()
        sdk.mkdir(parents=True,exist_ok=True)
        tools_at(sdk,args.fetch)
        jdk=jdk_at(args.jdk)
        with tempfile.TemporaryDirectory(prefix='verify-') as scratch:
            subprocess.run([jdk/'javac.exe','-encoding','UTF-8','-cp',sdk/'apksig.jar','-d',scratch,PROJECT/'tooling/SignPackage.java'],check=True)
            subprocess.run([jdk/'java.exe','-cp',os.pathsep.join([scratch,str(sdk/'apksig.jar')]),'SignPackage','--verify',args.verify.resolve()],check=True)
        badging=subprocess.check_output([sdk/'aapt2.exe','dump','badging',args.verify.resolve()]).decode('utf-8','replace')
        require("package: name='cn.forestime.community.mobile'" in badging and "versionName='1.44.0'" in badging and "versionCode='14400'" in badging,'Unexpected package or version')
        require("android.permission.INTERNET" not in badging and "android.permission.RECORD_AUDIO" not in badging,'Unexpected permissions')
        print('APK SHA256',verify(args.verify,collect_www(args.www.resolve())))
        return
    require(args.work and args.out,'Build mode needs --work and --out')
    sdk=args.tools.resolve(); work=args.work.resolve(); out=args.out.resolve(); www=args.www.resolve()
    require(out.suffix=='.apk' and www.is_dir(),'Choose a .apk file and a valid www directory.')
    require(not work.is_relative_to(PROJECT.parents[1]),'Pass an external --work directory for private test signing data.')
    for f in (sdk,work,out.parent):
        require(f!=www and www not in f.parents,'Do not write build material into www.')
        f.mkdir(parents=True,exist_ok=True)
    assets=collect_www(www)
    tools_at(sdk,args.fetch)
    jdk=jdk_at(args.jdk)
    key_dir=work/'community-signing';key_dir.mkdir(mode=0o700,exist_ok=True)
    key_path=key_dir/'forestime-community-test.p12';password_path=key_dir/'community.pass'
    def run(*args,secure=False,capture=False):
        env={k:v for k,v in os.environ.items() if k in ('TEMP','TMP','SYSTEMROOT','WINDIR','COMSPEC','PATH','PATHEXT','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS','USERPROFILE','LOCALAPPDATA')}
        if secure:env['FORESTIME_COMMUNITY_SIGN_PASSWORD']=password_path.read_text(encoding='ascii')
        return subprocess.run([str(s) for s in args],env=env,check=True,stdout=subprocess.PIPE if capture else None).stdout
    if not key_path.exists():
        if not password_path.exists():password_path.write_text(secrets.token_urlsafe(30),encoding='ascii')
        run(jdk/'keytool.exe','-genkeypair','-alias','forestime-community','-keyalg','RSA','-keysize','3072',
            '-validity','10000','-dname','CN=Forestime Community Local Test','-keystore',key_path,'-storetype','PKCS12',
            '-storepass:env','FORESTIME_COMMUNITY_SIGN_PASSWORD','-noprompt',secure=True)
    require(password_path.is_file(),'Missing local signing password file. Restore the private test signing files before rebuilding.')
    with tempfile.TemporaryDirectory(prefix='build-',dir=work) as scratch:
        wd=Path(scratch).resolve()
        require(wd.parent==work,'Unexpected work directory')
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
        run(jdk/'java.exe','-cp',os.pathsep.join([str(tool),str(sdk/'apksig.jar')]),'SignPackage',wd/'unsigned.apk',signed,key_path,secure=True)
        digest=verify(signed,assets)
        badging=run(aapt,'dump','badging',signed,capture=True).decode('utf-8','replace')
        require("package: name='cn.forestime.community.mobile'" in badging and "launchable-activity: name='cn.forestime.community.mobile.MainActivity'" in badging,'Bad app manifest')
        require("android.permission.INTERNET" not in badging and "android.permission.RECORD_AUDIO" not in badging,'Unexpected permissions')
        shutil.copyfile(signed,out)
        require(sha(out.read_bytes())==digest,'Output copy checksum failed')
        require("versionName='1.44.0'" in badging and "versionCode='14400'" in badging,'Wrong package version')
        (work/'badging.txt').write_text(badging,encoding='utf-8')
        (work/'verified.json').write_text(json.dumps({
            "apk":out.name,"sha256":digest,"size":out.stat().st_size,"api":[26,35],"verifiedSchemes":[2,3],
            "aligned":True,"deviceTested":False,"artifacts":{k:v[1] for k,v in ARTIFACTS.items()},
            "assets":{k:sha(v) for k,v in assets.items()}},indent=2),encoding='utf-8')
        print('APK',out.name,'bytes',out.stat().st_size,'SHA256',digest,'assets',len(assets))
if __name__=='__main__':main()
