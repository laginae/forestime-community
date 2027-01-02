// SPDX-License-Identifier: MPL-2.0
// Community packaging never installs into a running desktop or publishes a release.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const script=fileURLToPath(new URL('./tools/bundle.py',import.meta.url));
const result=spawnSync(process.platform==='win32'?'python.exe':'python3',['-B','-X','utf8',script,...process.argv.slice(2)],{stdio:'inherit',windowsHide:true});
process.exitCode=result.status??1;
