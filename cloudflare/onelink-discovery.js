// Reuse the exact central identity contract instead of guessing additional login endpoints.
import {discoverOneLink} from "../central-sdk/sso-contract.mjs";
export async function inspectOneLink(env){
 try{const m=await discoverOneLink(env);return {configured:true,...m,pkce_s256_supported:true}}
 catch{return {configured:false,reason:"OneLink discovery unavailable or contract mismatch"}}
}
