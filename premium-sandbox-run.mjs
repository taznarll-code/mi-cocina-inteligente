import {startSandbox} from './premium-sandbox-start.mjs';
import {connectSandboxDatabase} from './premium-sandbox-postgres.mjs';
import {connectTestStripe} from './premium-sandbox-stripe.mjs';
import {fetchVerifiedUser} from './premium-sandbox-auth.mjs';
try{
 const result=await startSandbox({connectDatabase:async url=>{const {Pool}=await import('pg');return connectSandboxDatabase(url,Pool)},connectStripe:connectTestStripe,fetchUser:fetchVerifiedUser});
 if(!result.enabled)console.log('Premium sandbox disabled');
 else {console.log('Premium sandbox listening on loopback');for(const sig of ['SIGINT','SIGTERM'])process.once(sig,async()=>{try{await result.close()}catch{process.exitCode=1}});}
}catch{console.error('Premium sandbox startup rejected');process.exitCode=1;}
