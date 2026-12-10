export async function privateInput(label='private configuration'){
 const terminal=process.stdin.isTTY;if(terminal)process.stdin.setRawMode(true);
 process.stderr.write('Ready for '+label+' on stdin (input is hidden).\n');let value='';
 await new Promise(resolve=>{const done=()=>{process.stdin.removeAllListeners('data');process.stdin.removeAllListeners('end');if(terminal)process.stdin.setRawMode(false);process.stdin.pause();resolve();};process.stdin.setEncoding('utf8');process.stdin.on('data',s=>{value+=s;if(value.includes('\u0003'))process.exit(130);if(value.length>100000)process.exit(1);if(value.includes('\n'))done();});process.stdin.once('end',done);process.stdin.resume();});return JSON.parse(value);
}
