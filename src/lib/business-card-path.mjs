export function businessCardPath(path){
 if(typeof path!=="string"||path.length>400||!/^\/[a-z]{2}(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){4}$/.test(path))throw Error("Invalid published business address");
 return "/onelink/business-card?path="+encodeURIComponent(path);
}
