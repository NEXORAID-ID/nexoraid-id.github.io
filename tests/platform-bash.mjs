import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const executable=process.platform==='win32'
 ?join(process.env.ProgramFiles||'C:\\Program Files','Git','bin','bash.exe')
 :'bash';

export function runBash(args,options={}){
 if(process.platform==='win32'&&!existsSync(executable))throw Error('Git Bash is required for Windows shell verification');
 return spawnSync(executable,args,{encoding:'utf8',...options});
}

export function bashSyntax(url){return runBash(['-n',fileURLToPath(url)]);}
export function bashFile(url){return fileURLToPath(url);}
