import prisma from "@/lib/db";

// Public campaigns only. Never enumerate or automatically advertise customer-specific codes.
// Set EKORA_HOME_PROMO_CODE to an approved public coupon with an expiry, then revalidate /.
export async function getHomeOffer() {
  const code=process.env.EKORA_HOME_PROMO_CODE?.trim();
  if(!code) return null;
  try {
    const coupon=await prisma.coupon.findUnique({
      where:{code},
      select:{code:true,status:true,startDate:true,expiryDate:true,discountValue:true,
        discountType:true,minOrderAmount:true,maxDiscountAmount:true,maxUsageLimit:true,usageCount:true,perCustomerLimit:true}
    });
    if(!coupon || coupon.status!=="ACTIVE" || !coupon.expiryDate || coupon.discountValue<=0 ||
        coupon.startDate.getTime()>Date.now() || coupon.expiryDate.getTime()<=Date.now() || coupon.startDate>=coupon.expiryDate ||
        (coupon.maxUsageLimit!=null && coupon.usageCount>=coupon.maxUsageLimit)) return null;
    const money=(paise:number)=>"₹"+(paise/100).toLocaleString("en-IN");
    const percent=coupon.discountType==="PERCENTAGE";
    const terms=[
      (percent?coupon.discountValue+"%":money(coupon.discountValue))+" off",
      coupon.minOrderAmount>0?"on orders from "+money(coupon.minOrderAmount):"",
      percent && coupon.maxDiscountAmount?"up to "+money(coupon.maxDiscountAmount):"",
      coupon.perCustomerLimit>0?"limit "+coupon.perCustomerLimit+" per customer":""
    ].filter(Boolean).join(" · ");
    return {code:coupon.code,terms,starts:coupon.startDate.getTime(),ends:coupon.expiryDate.getTime()};
  } catch {
    // A failed campaign lookup should never block the storefront.
    return null;
  }
}
