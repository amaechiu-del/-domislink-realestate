export type Presentation={description?:string;property_kind:string;bedrooms:number|null;visual_mode:string;visual_style:string;photo:boolean;agency?:{slug:string;name:string;theme:string}};
export type Listing={id:string;title:string;location_label:string;community_slug:string;community_name:string;price:number;type:string;status:string;created_at?:string;latitude?:number|null;longitude?:number|null;presentation?:Presentation};
export const labels:Record<string,string>={rent:"For rent",sale:"For sale",service:"Local service",tenant:"Tenant request"};
export const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(n);
export const listingPath=(id:string)=>"/onelink/listing/"+encodeURIComponent(id);
export const publicOnly=process.env.NEXT_PUBLIC_MARKETPLACE_RELEASE_MODE!=="full";
export const enquiriesEnabled=!publicOnly||process.env.NEXT_PUBLIC_MARKETPLACE_ENQUIRIES_ENABLED==="true";
export async function loadListing(id:string,signal?:AbortSignal){
 const response=await fetch("/api/onelink/listing-detail?id="+encodeURIComponent(id),{cache:"no-store",signal});
 if(response.status===404)return null;
 if(!response.ok)throw Error("Property temporarily unavailable");
 const data=await response.json();
 if(data?.listing?.id!==id)throw Error("Invalid property response");
 return data.listing as Listing;
}
