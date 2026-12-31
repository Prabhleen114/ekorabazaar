export const ranges = [
  {name:"Perfumery", title:"Fragrance oils", image:"photo0", action:"Shop fragrances", url:"/wholesale/fine-fragrances", links:[["Fine fragrances","/wholesale/fine-fragrances"],["Attar bottles","/wholesale/attar-perfume-bottles"],["Perfume bases","/wholesale/perfume-bases"]]},
  {name:"Home & car scents", title:"Home & car scents", image:"supply7", action:"Shop diffusers",url:"/shop?category=Car%20Hanging%20Diffusers",links:[["Car refills","/wholesale/car-diffuser-bases"],["Reed oils","/wholesale/scented-reed-diffuser-bases"],["Bottles & reeds","/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks"]]},
  {name:"Candle making",title:"Candle making",image:"photo1",action:"Shop candle supplies",url:"/shop?discipline=candle-studio",links:[["Waxes","/wholesale/candle-waxes-additives"],["Wicks","/wholesale/wick-systems-hardware"],["Candle jars","/shop?category=Candle%20Jars%20%26%20Containers"]]},
  {name:"Soap making",title:"Soap making",image:"photo2",action:"Shop soap bases",url:"/wholesale/artisan-soap-bases",links:[["Bases","/wholesale/artisan-soap-bases"],["Moulds","/shop?category=Soap%20%26%20Bar%20Moulds"],["Pigments","/shop?category=Micas%20%26%20Pigments"]]},
  {name:"Moulds & casting",title:"Moulds & casting",image:"photo3",action:"Shop moulds",url:"/shop?department=Precision%20Studio%20Moulds",links:[["Candle moulds","/wholesale/candle-pillar-moulds"],["Resin & stone","/shop?category=Eco-Resin%20%26%20Stone%20Moulds"],["Gypsum","/shop?q=gypsum"]]},
  {name:"Skin & hair care",title:"Skin & hair care",image:"supply4",action:"Shop skincare",url:"/wholesale/skincare-body-bases",links:[["Hair care","/wholesale/haircare-wash-bases"],["Lip care","/shop?q=lip%20balm"],["Body butter","/shop?q=body%20butter"]]},
  {name:"Ingredients",title:"Ingredients",image:"supply5",action:"Shop actives",url:"/wholesale/cosmetic-formulation-actives",links:[["Butters & oils","/wholesale/raw-butters-carrier-oils"],["Hydrosols","/wholesale/hydrosols-floral-waters"],["Preservatives","/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals"]]},
  {name:"Packaging",title:"Bottles & packaging",image:"supply6",action:"Shop packaging",url:"/shop?department=Vessels%20%26%20Packaging%20Studio",links:[["Bottles","/wholesale/attar-perfume-bottles"],["Jars","/shop?category=Cosmetic%20Jars%20%26%20Bottles"],["Boxes & mailers","/wholesale/packaging-boxes-mailers"]]},
  {name:"Tools & equipment",title:"Studio tools",image:"supply8",action:"Shop tools",url:"/wholesale/studio-equipment",links:[["Pouring tools","/wholesale/mixing-pouring-tools"],["Wick tools","/wholesale/wick-systems-hardware"],["Kits","/wholesale/diy-starter-kits"]]}
];
export const shelves: [string,number,string][] = [
 ["Fragrance oils",0,"/wholesale/fragrance-oils"],["Bottles & jars",6,ranges[7].url],["Candle wax",1,ranges[2].links[0][1]],["Silicone moulds",3,ranges[4].url],["Diffuser supplies",7,ranges[1].url],["Soap bases",2,ranges[3].url],["Skincare bases",4,ranges[5].url],["Raw ingredients",5,ranges[6].url],["Studio tools",8,ranges[8].url]
];
export const symbols: Record<string,string> = {
'Perfumery':'M9 3h6v3H9z M10 6v3m4-3v3M7 9h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm2 4h6v4H9z',
'Home & car scents':'M9 11 5 3m7 8V2m3 9 4-8M8 10h8v3c2 1 3 2 3 4v3q0 1-1 1H6q-1 0-1-1v-3q0-3 3-4zm0 3h8',
'Candle making':'M5 10h14v10q0 1-1 1H6q-1 0-1-1zM12 10V8m0 0C8 8 10 4 13 2c-1 3 4 5-1 6ZM8 14v3',
'Soap making':'M2 16q0-4 4-4h11q4 0 4 4v1q0 4-4 4H6q-4 0-4-4zm4 0h9M7 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm7-3a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 0 0-3.2 0ZM17 9h.2',
'Moulds & casting':'M9 7c-1-7 7-7 6 0 6-4 10 3 3 5 7 3 2 10-3 5 1 7-7 7-6 0-5 5-10-2-3-5-7-2-3-9 3-5ZM9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
'Skin & hair care':'M3 11h18v3H3zM4 14v5q0 2 2 2h12q2 0 2-2v-5M7 11C6 6 14 8 14 3c3 2 5 5 3 8',
'Ingredients':'M20 3C15 6 4 3 4 13a7 7 0 0 0 7 7c10 0 10-12 9-17ZM3 22 15 10',
'Packaging':'M3 7 12 2l9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5v4',
'Tools & equipment':'M3 4h17l-3 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8zm2 5h5m-5 4h4m-4 4h5m7-6h4v6h-4',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
sample:'M8 3h8M10 3v6L4 19q-1 2 1 2h14q2 0 1-2L14 9V3M8 13h8',
file:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h6m-6 4h3',
repeat:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
chat:'M4 16a9 9 0 1 1 4 4l-6 2zM8 10h8m-8 4h5',
truck:'M2 6h12v11H8m-4 0H2V6m12 3h4l4 5v3h-2m-4 0h-2m-10 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
star:'m12 2 2.9 6.4 7.1.8-5.4 4.8 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.8Z',
next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',play:'m7 4 12 8-12 8Z',pause:'M8 5v14m8-14v14',
search:'M3 10a7 7 0 1 0 14 0 7 7 0 0 0-14 0M16 16l5 5',
user:'M8 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM4 21v-2a8 6 0 0 1 16 0v2',
bag:'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
menu:'M3 6h18M3 12h18M3 18h18',close:'m5 5 14 14M5 19 19 5'
};
export const services=[
 ["sample","Sample packs","Try scents before a bulk order","/samples"],
 ["repeat","Past orders","Find your previous purchases","/account?tab=orders"],
 ["chat","Bulk enquiries","Ask about price and MOQ","/contact"],
 ["truck","In-stock supplies","Browse available stock","/shop?inStockOnly=true"]
];
