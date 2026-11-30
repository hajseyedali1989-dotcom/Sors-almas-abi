import { createAppServer } from './app.js';
import { closePool } from './db.js';
import { assertSecurityConfig } from './security.js';
assertSecurityConfig();
const server=createAppServer();
const port=Number(process.env.PORT||3000);
server.listen(port,'0.0.0.0',()=>console.log(`ALMAS ABI listening on ${port}`));
let closing=false;
async function shutdown(){if(closing)return;closing=true;server.close(async()=>{try{await closePool();}finally{process.exit(0);}});setTimeout(()=>process.exit(1),10000).unref();}
process.on('SIGTERM',shutdown);
process.on('SIGINT',shutdown);
