import {DurableObject} from 'cloudflare:workers';
import schema from '../migrations/0001_auth.sql';
import {authRoute,currentUser,HttpError,json} from './auth.mjs';
import {SqlDatabase} from './sql.mjs';
export class QuantumAuth extends DurableObject{
 constructor(ctx,env){super(ctx,env);ctx.storage.sql.exec(schema);this.config={...env,AUTH_DB:new SqlDatabase(ctx.storage)};}
 async fetch(request){try{return await authRoute(request,this.config);}catch(e){if(e instanceof HttpError)return json({error:e.message},e.status,e.status===429?{'Retry-After':'60'}:{});return json({error:'Unable to complete sign-in. Please try again.'},503);}}
 async user(cookie){return currentUser(new Request(this.config.APP_ORIGIN,{headers:{Cookie:cookie||''}}),this.config);}
}
