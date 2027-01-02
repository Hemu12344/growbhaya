import mongoose from 'mongoose'
const item=new mongoose.Schema({
 productId:{type:mongoose.Schema.Types.ObjectId,required:true},
 name:{type:String,required:true,maxlength:150},
 sku:{type:String,required:true,maxlength:80},
 variantLabel:{type:String,default:'',maxlength:80},
 quantity:{type:Number,required:true,min:1,max:100,validate:Number.isSafeInteger},
 tax:mongoose.Schema.Types.Mixed,
 unitPriceMinor:{type:Number,required:true,min:0,max:100000000,validate:Number.isSafeInteger}
},{_id:false})
const schema=new mongoose.Schema({
 workspaceId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 businessId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 reference:{type:String,required:true,immutable:true},
 requestHash:{type:String,select:false,immutable:true},
 testOrder:{type:Boolean,default:false,immutable:true},
 items:{type:[item],required:true,validate:v=>v.length>0&&v.length<=20},
 currency:{type:String,enum:['INR'],default:'INR'},
 subtotalMinor:Number,
 discountMinor:{type:Number,default:0},
 shippingMinor:{type:Number,default:0},
 couponCode:{type:String,default:'',maxlength:24},
 alertBinding:{type:String,select:false},alertAt:{type:Date,select:false},alertCode:{type:String,select:false},
 handoffReportedAt:{type:Date,select:false},
 deliveryAgent:{type:mongoose.Schema.Types.ObjectId,select:false},grantVersion:{type:Number,select:false},
 deliveryVersion:Number,deliverySharedUntil:Date,
 deliveryEstimate:{type:String,immutable:true},
 deliveryPin:{type:String,default:'',maxlength:6},
 totalMinor:{type:Number,required:true,min:0,validate:Number.isSafeInteger},
 buyerId:{type:mongoose.Schema.Types.ObjectId,immutable:true},
 customerName:{type:String,required:true,maxlength:100},
 customerPhone:{type:String,required:true,match:/^\+[1-9]\d{6,14}$/},
 fulfillmentMethod:{type:String,enum:['arrange','pickup','delivery'],default:'arrange'},
 deliveryAddress:{type:String,default:'',maxlength:500},
 deliveryProgress:{type:String,enum:['preparing','ready','dispatched','outForDelivery'],default:'preparing'},
 feedback:{type:new mongoose.Schema({rating:{type:Number,min:1,max:5,required:true,validate:Number.isInteger},comment:{type:String,maxlength:500,default:''},submittedAt:{type:Date,required:true}},{_id:false}),default:undefined},
 fulfilledAt:Date,
 returnWindowDays:{type:Number,default:0,min:0,max:30},
 returnRequest:{type:new mongoose.Schema({quantities:{type:[Number],default:undefined},exchange:Boolean,refundMinor:Number,status:{type:String,enum:['requested','approved','rejected','received','closed'],required:true},reason:{type:String,required:true,maxlength:500},requestedAt:{type:Date,required:true},updatedAt:{type:Date,required:true},restocked:Boolean},{_id:false}),default:undefined},
 status:{type:String,enum:['pending','confirmed','fulfilled','cancelled'],default:'pending'},
 gatewayOrderId:{type:String,match:/^order_[A-Za-z0-9]+$/},
 gatewayPaymentId:{type:String,match:/^pay_[A-Za-z0-9]+$/},
 merchantKeyId:{type:String,select:false},
 paymentMode:{type:String,enum:['test','live']},
 seller:{type:mongoose.Schema.Types.Mixed,select:false,immutable:true},
 invoiceDraft:{type:mongoose.Schema.Types.Mixed,select:false},
 creditDraft:{type:mongoose.Schema.Types.Mixed,select:false},
 pointsUsed:{type:Number,immutable:true},
 pointsEarned:{type:Number,immutable:true},
 cash:{type:Boolean,immutable:true},
 slot:{type:String,immutable:true},
 shipment:{type:new mongoose.Schema({carrier:String,awb:String,url:String,assignedTo:String},{_id:false}),default:undefined},
 remittance:{type:String,enum:['pending','discrepancy','settled']},
 operations:{type:[new mongoose.Schema({
  key:String,fingerprint:String,restock:Boolean,action:String,actor:mongoose.Schema.Types.ObjectId,at:Date,amountMinor:Number,feeMinor:Number,reference:String,reason:String
 },{_id:false})],default:undefined},
 paidAt:Date,
 refundedAt:Date,
 refundPending:Boolean,
 pendingRefundIds:{type:[String],select:false,default:undefined},
 paymentRevision:{type:Number,select:false},
 refundedMinor:{type:Number,default:0,min:0},
 paymentAttempt:{type:String,enum:['creating','ready','review']},
 paymentStatus:{type:String,enum:['unpaid','paid','refunded'],default:'unpaid'}
},{timestamps:true})
schema.index({workspaceId:1,businessId:1,alertBinding:1,createdAt:1},{partialFilterExpression:{alertBinding:{$type:'string'}}})
schema.index({workspaceId:1,businessId:1,reference:1},{unique:true})
schema.index({workspaceId:1,businessId:1,createdAt:-1})
schema.index({gatewayOrderId:1},{unique:true,sparse:true})
schema.index({gatewayPaymentId:1},{unique:true,sparse:true})
schema.index({workspaceId:1,businessId:1,buyerId:1,createdAt:-1})
export default mongoose.model('StoreOrder',schema)
