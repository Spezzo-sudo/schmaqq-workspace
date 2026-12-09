/** Operator step: mark a registered device as the server worker, or take that status back.
 * Server status is never self-reported by a runner (09.12.2026). Only a device marked here (or the
 * existing server worker, once, by the migration in placement.mjs) receives GitHub App tokens,
 * may report live previews and can serve as a project's team workshop.
 * Runs as the Studio service account against its database.
 * Usage: STUDIO_DATA_DIR=... node selfhost/server-worker.mjs grant|revoke DEVICE_ID
 */
import path from 'node:path';
import {openStore} from './store.mjs';
import {grantServerWorker,revokeServerWorker} from './placement.mjs';

const [action,device]=process.argv.slice(2);
if(!['grant','revoke'].includes(action)||!/^[\w-]{1,100}$/.test(device??''))throw new Error('Aufruf: node selfhost/server-worker.mjs grant|revoke GERAETE_ID');
const db=openStore(path.resolve(process.env.STUDIO_DATA_DIR??'.studio','studio.sqlite'),{seedProjects:false});
try{
 if(action==='grant')grantServerWorker(db,device);else revokeServerWorker(db,device);
 console.log(action==='grant'?'Gerät ist jetzt Server-Worker: '+device:'Server-Status entfernt: '+device);
}finally{db.close();}
