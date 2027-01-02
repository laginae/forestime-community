#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""本机签名导出。只使用 Mac 已有开发团队和 Xcode 配置，不上传，不创建证书。"""
import argparse
import hashlib
import plistlib
import re
import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = 'cn.forestime.community.mobile'
VERSION = '2.0.1'
BUILD = '20004'


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def options(raw):
    config = plistlib.loads(raw)
    require(isinstance(config, dict), 'Expected an export options dictionary.')
    require(config.get('destination') == 'export', 'Only local export is allowed.')
    require(config.get('method') in ('release-testing', 'ad-hoc', 'app-store-connect', 'app-store'),
            'Choose a distribution method for a local IPA.')
    require(isinstance(config.get('teamID'), str) and re.fullmatch(r'[A-Z0-9]{10}', config['teamID']), 'Supply the signing team ID.')
    require(config.get('signingStyle', 'automatic') == 'automatic', 'The archive project uses automatic signing.')
    require(config.get('thinning', '<none>') == '<none>' and 'manifest' not in config, 'Only a single local IPA is supported.')
    config.update(uploadSymbols=False, manageAppVersionAndBuildNumber=False)
    return config


def check_assets(assets):
    allowed = set((HERE.parent / 'tools/web-assets.txt').read_text(encoding='utf8').splitlines())
    paths = list(assets.iterdir())
    require(not assets.is_symlink() and all(p.is_file() and not p.is_symlink() for p in paths)
            and {p.name for p in paths} == allowed, 'Unexpected or missing offline assets.')
    digest = hashlib.sha256((HERE.parent/'tools/cache.js').read_bytes())
    for name in sorted(allowed - {'sw.js'}):
        data = (assets / name).read_bytes()
        require(not re.search(rb'(?i)sk-(?:or-v1-)?[A-Za-z0-9_-]{18,}|-----BEGIN PRIVATE KEY-----|ghp_[a-zA-Z0-9]{32}|github_pat_', data),
                'Unexpected credential-like material in assets.')
        digest.update(name.encode());digest.update(data)
    require(("const version='" + digest.hexdigest()[:16]).encode() in (assets / 'sw.js').read_bytes(), 'Rebuild the web cache first.')


def verify_resources(app):
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    require((info['CFBundleIdentifier'], info['CFBundleShortVersionString'], info['CFBundleVersion'])
            == (APP, VERSION, BUILD), 'Unexpected bundle identity, version or build number.')
    assets = HERE.parent / 'www'
    packaged = app / 'www'
    expected = {p.name for p in assets.iterdir() if p.is_file()}
    actual = {p.relative_to(packaged).as_posix() for p in packaged.rglob('*') if p.is_file()}
    require('index.html' in expected and expected == actual, 'Unexpected or missing page resources.')
    require(all((assets / n).read_bytes() == (packaged / n).read_bytes() for n in expected), 'App resources changed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--options', type=Path, required=True, help='Private ExportOptions.plist outside source')
    parser.add_argument('--output', type=Path, required=True, help='New .ipa path outside source')
    args = parser.parse_args()
    require(sys.platform == 'darwin', 'A Mac with Xcode and an existing Apple signing identity is required.')
    source = args.options.resolve()
    destination = args.output.resolve()
    require(all(HERE.parent not in f.parents for f in [source, destination]), 'Keep private files outside mobile/.')
    require(destination.suffix == '.ipa' and not destination.exists() and not args.output.is_symlink(),
            'Choose a new .ipa output file.')
    conf = options(source.read_bytes())
    check_assets(HERE.parent / 'www')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        folder = Path(temp)
        manifest, archive, export = folder / 'options.plist', folder / 'Forestime.xcarchive', folder / 'export'
        manifest.write_bytes(plistlib.dumps(conf))
        def run(*command):
            subprocess.run(command, check=True, cwd=HERE)
        # Do not add -allowProvisioningUpdates or an upload destination here.
        run('/usr/bin/xcodebuild', '-project', 'Forestime.xcodeproj', '-scheme', 'Forestime',
            '-configuration', 'Release', '-destination', 'generic/platform=iOS',
            '-derivedDataPath', folder / 'derived', '-archivePath', archive,
            'DEVELOPMENT_TEAM=' + conf['teamID'], 'archive')
        run('/usr/bin/xcodebuild', '-exportArchive', '-archivePath', archive,
            '-exportOptionsPlist', manifest, '-exportPath', export)
        ipas = list(export.glob('*.ipa'))
        require(len(ipas) == 1, 'Expected one exported IPA.')
        ipa = ipas[0]
        with zipfile.ZipFile(ipa) as package:
            require(not package.testzip(), 'IPA is damaged.')
        extracted = folder / 'check'
        run('/usr/bin/ditto', '-x', '-k', ipa, extracted)
        app = extracted / 'Payload' / 'Forestime.app'
        run('/usr/bin/codesign', '--verify', '--deep', '--strict', app)
        raw = subprocess.check_output(['/usr/bin/codesign', '-d', '--entitlements', ':-', app], stderr=subprocess.PIPE)
        grants = plistlib.loads(raw)
        require(grants.get('com.apple.developer.team-identifier') == conf['teamID']
                and grants.get('get-task-allow', False) is False, 'Wrong signing team or debug entitlements.')
        verify_resources(app)
        digest = hashlib.sha256(ipa.read_bytes()).hexdigest()
        # A second concurrent invocation must never replace a finished package.
        os.link(ipa, destination)
        require(hashlib.sha256(destination.read_bytes()).hexdigest() == digest, 'Output copy mismatch.')
        print('IPA', VERSION, 'build', BUILD, 'SHA256', digest)


if __name__ == '__main__':
    main()
