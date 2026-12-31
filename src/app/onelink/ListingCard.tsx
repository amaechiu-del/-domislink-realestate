"use client";
import {Listing,labels,money,listingPath} from "../../lib/listing-ui";
export default function ListingCard({listing,saved,ready,toggle}:{listing:Listing;saved:boolean;ready:boolean;toggle:()=>void}){
 return <article className="property-card">
  <span className={"property-type type-"+listing.type}>{labels[listing.type]||listing.type}</span>
  <a className="property-card-title" href={listingPath(listing.id)}>{listing.title}</a>
  <p className="property-location">{listing.location_label} · {listing.community_name||listing.community_slug}</p>
  <strong className="property-price">{money(listing.price)}</strong>
  <span className="property-community">Listed in a verified community</span>
  <div className="property-card-actions"><a className="property-primary" href={listingPath(listing.id)}>View details</a><button disabled={!ready} className="property-secondary" aria-pressed={saved} onClick={toggle}>{saved?"★ Saved":"☆ Save"}</button></div>
 </article>
}
