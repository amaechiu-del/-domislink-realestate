// Property's existing OneLink gateway issues opaque user access tokens. Never accept an ID token as API authorization.
import {validClient,verifyOpaqueAccessToken} from "../central-sdk/sso-contract.mjs";
export async function verifyOneLinkToken(token,env,fetcher=fetch){
 if(!validClient(env.ONELINK_AUDIENCE))throw Error("OneLink client not configured");
 if(env.ONELINK_CLIENT_ID&&env.ONELINK_CLIENT_ID!==env.ONELINK_AUDIENCE)throw Error("OneLink client audience mismatch");
 return verifyOpaqueAccessToken(token,env,env.ONELINK_AUDIENCE,fetcher);
}
