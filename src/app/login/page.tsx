import {redirect} from "next/navigation";
import {getSsoConfig} from "../../lib/central/session";
export const dynamic="force-dynamic";
export default function CentralAccountEntry(){
 // One global identity. Never collect a separate Property password or simulate account creation.
 redirect(getSsoConfig()?"/api/onelink/login":"https://sso.domislink.com/");
}
