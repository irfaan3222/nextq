(function(){
const sizes=['S','M','L','XL','XXL','XXXL'];
const shirtImages=[
 '/assets/products/shirt-stripe-oxford.jpg','/assets/products/shirt-utility-overshirt.jpg','photo-1620012253295-c15a3e2f1d0a','photo-1603252109303-2751441dd157',
 'photo-1602810318383-e386cc2a3ccf','photo-1603252110481-7ba873bf42ab','photo-1598554747436-c9293d6a588f','photo-1607345366928-199ea26cfe3e',
 'photo-1618354691373-d851c5c3a990','/assets/products/shirt-stripe-oxford.jpg','photo-1603252109303-2751441dd157','photo-1627225924765-552d49cf47ad',
 'photo-1603252110481-7ba873bf42ab','/assets/products/shirt-utility-overshirt.jpg','photo-1602810318383-e386cc2a3ccf','photo-1620012253295-c15a3e2f1d0a'
];
const pantImages=['/assets/products/pants-baggy-denim.jpg','/assets/products/pants-cargo.jpg','photo-1624378439575-d8705ad7ae80','photo-1473966968600-fa801b869a1a','/assets/products/pants-cargo.jpg','photo-1515886657613-9f3515b0c78f','photo-1506629905607-d9a7d1d2a9c2','photo-1475180098004-ca77a66827be','/assets/products/pants-cargo.jpg','/assets/products/pants-baggy-denim.jpg','photo-1517438476312-10d79c077509','photo-1503342217505-b0a15ec3261c','photo-1551028719-00167b16eac5','/assets/products/pants-baggy-denim.jpg','/assets/products/pants-cargo.jpg','photo-1624378439575-d8705ad7ae80'];
const mixedImages=[shirtImages[0], 'photo-1556821840-3a63f95609a7',pantImages[0],'photo-1521572163474-6864f9cf17ab','photo-1551028719-00167b16eac5',pantImages[6],shirtImages[7],'photo-1556821840-3a63f95609a7',pantImages[4],shirtImages[5],'photo-1556821840-3a63f95609a7',shirtImages[2],'photo-1521572163474-6864f9cf17ab',pantImages[8],shirtImages[11],'photo-1544441893-675973e31985'];
const shirtNames=['Stripe Oxford Shirt','Utility Overshirt','Denim Work Shirt','Check Casual Shirt','Twill Cargo Shirt','Textured Linen Shirt','Classic Black Shirt','Bold Stripe Shirt','Premium Cotton Shirt','Plaid Flannel Shirt','Mandarin Shirt','Printed Resort Shirt','Contrast Stitch Shirt','Floral Print Shirt','Stripe Linen Shirt','Casual Check Shirt'];
const pantNames=['Baggy Denim Pants','Cargo Pants','Relaxed Fit Jeans','Wide Leg Trousers','Utility Cargo Pants','Straight Fit Jeans','Parachute Pants','Corduroy Pants','Relaxed Cargo Pants','Loose Fit Jeans','Pleated Trousers','Denim Cargo Pants','Tapered Chinos','Classic Chinos','Textured Trousers','Linen Pants'];
const mixedNames=['Stripe Oxford Shirt','Oversized Hoodie','Baggy Denim Pants','Graphic T-Shirt','Cropped Denim Jacket','Corduroy Pants','Plaid Flannel Shirt','Basic Sweatshirt','Utility Cargo Pants','Knit Polo Shirt','Cargo Hoodie','Denim Work Shirt','Basic T-Shirt','Pleated Trousers','Printed Resort Shirt','Puffer Jacket'];
const prices=[1899,2199,2299,1799,1999,2199,1799,1899,1999,2299,1899,1999,2299,1999,2199,1899];
const makeStock=(i)=>{const stock={};sizes.forEach((s,j)=>{stock[s]=((i*3+j*2+1)%5===0)?0:((i+j*2)%7)+1});return stock};
const makeProducts=(names,images,category,offset=0)=>names.map((name,i)=>({id:`${category}-${i}`,name,category,price:prices[(i+offset)%prices.length],image:images[i],stock:makeStock(i+offset),popular:((i*7+offset*3)%17)}));
const shirts=makeProducts(shirtNames,shirtImages,'Shirts',0), pants=makeProducts(pantNames,pantImages,'Pants',3), mixed=makeProducts(mixedNames,mixedImages,'Mixed',6).map((p,i)=>({...p,category:/Pants|Jeans|Trousers|Chinos/.test(p.name)?'Pants':'Shirts'}));
let products=[...shirts,...pants,...mixed];

window.UT_SIZES=sizes;
window.UT_SEED_PRODUCTS=products;

})();
