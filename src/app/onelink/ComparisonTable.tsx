"use client";
import {Listing,labels,money,listingPath} from "../../lib/listing-ui";
export default function ComparisonTable({listings}:{listings:Listing[]}){
 if(listings.length<2)return null;
 const fields:[string,(x:Listing)=>string][]=[["Advertised price",x=>money(x.price)],["Category",x=>labels[x.type]||x.type],["Location",x=>x.location_label],["Community",x=>x.community_name||x.community_slug]];
 return <div role="region" aria-label="Property comparison" tabIndex={0} style={{overflowX:"auto",background:"white",padding:12,borderRadius:14,marginBottom:16}}><table style={{borderCollapse:"collapse",minWidth:Math.max(330,listings.length*145)}}><caption style={{fontWeight:700,textAlign:"left",marginBottom:10}}>Compare {listings.length} properties</caption><thead><tr><th scope="col">Field</th>{listings.map(x=><th scope="col" key={x.id} style={{padding:8,textAlign:"left"}}><a href={listingPath(x.id)}>{x.title}</a></th>)}</tr></thead><tbody>{fields.map(([name,fn])=><tr key={name}><th scope="row" style={{padding:8,textAlign:"left"}}>{name}</th>{listings.map(x=><td key={x.id} style={{padding:8,borderTop:"1px solid #e3e7ee"}}>{fn(x)}</td>)}</tr>)}</tbody></table><p className="property-note">Advertised amounts may represent different categories or rental periods. Confirm terms with the advertiser before making comparisons.</p></div>
}
