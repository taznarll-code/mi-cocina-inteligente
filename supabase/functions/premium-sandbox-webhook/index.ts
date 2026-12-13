// Stripe sandbox webhook. Explicitly disabled unless server-side configuration enables it.
import pg from "npm:pg@8.16.3";
import {initializeEdgeSandbox} from "../_shared/premium-edge-bootstrap.mjs";
import {createPremiumEntry} from "../_shared/premium-entry.mjs";
const handler=createPremiumEntry({service:"webhook",readEnv:(key:string)=>Deno.env.get(key),initialize:initializeEdgeSandbox,Pool:pg.Pool});
Deno.serve(handler);
