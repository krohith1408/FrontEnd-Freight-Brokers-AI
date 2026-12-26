import React from 'react';
import { Search } from 'lucide-react';
export default function TopBar({currentPage}) {
 const titles={dashboard:'Operations Dashboard',inbox:'RFQ Inbox',review:'RFQ Review','route-map':'Freight Route Map','quote-builder':'Quote Builder',loads:'Loads',carriers:'Matched Carriers',customers:'Customers',reports:'Reports',settings:'Settings'};
 return <header className="h-16 bg-white border-b border-[#E2E8F0] px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs"><h1 className="text-xl font-bold text-[#0F172A]">{titles[currentPage]||'Freight Operations'}</h1><div className="relative hidden md:block w-72"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"/><input placeholder="Search RFQs in the inbox" onFocus={()=>{}} className="w-full pl-9 pr-4 py-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs"/><span className="sr-only">Search is available on the RFQ Inbox page</span></div></header>;
}
