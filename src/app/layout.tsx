import type {Metadata,Viewport} from "next";
import PropertyPwa from "./property-pwa";
import PropertyMobileNav from "./property-mobile-nav";
export const metadata:Metadata={title:"DomisLink Property",description:"Explore properties, communities and local services.",manifest:"/manifest.webmanifest",icons:{icon:"/property-192.png",apple:"/property-192.png"}};
export const viewport:Viewport={themeColor:"#14224b"};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body style={{margin:0}}><PropertyPwa/>{children}<PropertyMobileNav/></body></html>}
