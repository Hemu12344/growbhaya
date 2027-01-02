import mongoose from 'mongoose'
import Business from '../models/Business.js'

function contactProblem(body){
if(!body||typeof body!=='object')return 'Enter the business details.'
for(const [field,max] of Object.entries({address:500,postalCode:16,phone:40,hours:1500,googlePlaceId:300})){
 if(body[field]!==undefined&&(typeof body[field]!=='string'||body[field].trim().length>max))return 'Check '+field+'.'
}
if(body.phone&&!/^\+?[0-9 ()-]{7,40}$/.test(body.phone.trim()))return 'Check your business phone number.'
if(String(body.country).trim().toLowerCase()==='india'&&body.postalCode&&!/^[1-9]\d{5}$/.test(body.postalCode.trim()))return 'Enter a valid six-digit PIN.'
}

const cleanArray = (values) => {
if (!Array.isArray(values)) return []

return [...new Set(
values
.filter((value) => typeof value === 'string')
.map((value) => value.trim())
.filter(Boolean)
)]
}

const allowedArrayFields = [
'aliases',
'products',
'services',
'keywords',
'serviceAreas',
'competitors',
]

const allowedStringFields = [
'name',
'category',
'description',
'targetAudience',
'country',
'state',
'city',
'area',
'locality',
'website',
'googleBusinessUrl',
'address','postalCode','phone','hours','googlePlaceId',
]

export const createBusiness = async (req, res, next) => {
try {
const body = req.body
const problem=contactProblem(body)
if(problem)return res.status(400).json({message:problem})

for (const field of ['name', 'category', 'city']) {
if (
typeof body[field] !== 'string' ||
!body[field].trim()
) {
return res.status(400).json({
success: false,
message: `${field} is required.`,
})
}
}

for (const field of allowedStringFields) {
if (
body[field] !== undefined &&
typeof body[field] !== 'string'
) {
return res.status(400).json({
success: false,
message: `${field} must be a string.`,
})
}
}

for (const field of allowedArrayFields) {
if (
body[field] !== undefined &&
(!Array.isArray(body[field]) ||
body[field].some((item) => typeof item !== 'string'))
) {
return res.status(400).json({
success: false,
message: `${field} must be an array of strings.`,
})
}
}

if (
body.socialProfiles !== undefined &&
(
!body.socialProfiles ||
typeof body.socialProfiles !== 'object' ||
Array.isArray(body.socialProfiles)
)
) {
return res.status(400).json({
success: false,
message: 'socialProfiles must be an object.',
})
}

const businessData = {
workspaceId: req.workspaceId,
}

for (const field of allowedStringFields) {
if (body[field] !== undefined) {
businessData[field] = body[field].trim()
}
}

for (const field of allowedArrayFields) {
if (body[field] !== undefined) {
businessData[field] = cleanArray(body[field])
}
}

if (body.socialProfiles !== undefined) {
businessData.socialProfiles = body.socialProfiles
}

if(body.gstin !== undefined && body.gstin !== ''){
 return res.status(400).json({message:'Leave GSTIN blank to create your business. Verification is unavailable.'})
}
const business = await Business.create(businessData)

return res.status(201).json({
success: true,
message: 'Business created successfully.',
data: business,
})
} catch (error) {
next(error)
}
}

export const getBusinesses = async (req, res, next) => {
try {
const page = Math.max(Number(req.query.page) || 1, 1)
const limit = Math.min(
Math.max(Number(req.query.limit) || 20, 1),
100
)

const filter = {
workspaceId: req.workspaceId,
}

if (req.query.status === 'active') {
filter.isActive = true
} else if (req.query.status === 'archived') {
filter.isActive = false
}

const [businesses, total] = await Promise.all([
Business.find(filter)
.select(req.workspaceRole==='owner'?'+onboarding':'')
.sort({ createdAt: -1 })
.skip((page - 1) * limit)
.limit(limit)
.lean(),

Business.countDocuments(filter),
])

return res.status(200).json({
success: true,
count: businesses.length,
total,
page,
pages: Math.ceil(total / limit),
data: businesses,
})
} catch (error) {
next(error)
}
}

export const updateBusiness = async (req, res, next) => {
try {
const { businessId } = req.params
const body = req.body
const problem=contactProblem(body)
if(problem)return res.status(400).json({message:problem})

if (!mongoose.isValidObjectId(businessId)) {
return res.status(400).json({
success: false,
message: 'Valid business ID is required.',
})
}

const updates = {}

for (const field of allowedStringFields) {
if (body[field] !== undefined) {
if (typeof body[field] !== 'string') {
return res.status(400).json({
success: false,
message: `${field} must be a string.`,
})
}

if (
['name', 'category', 'city'].includes(field) &&
!body[field].trim()
) {
return res.status(400).json({
success: false,
message: `${field} cannot be empty.`,
})
}

updates[field] = body[field].trim()
}
}

for (const field of allowedArrayFields) {
if (body[field] !== undefined) {
if (
!Array.isArray(body[field]) ||
body[field].some((item) => typeof item !== 'string')
) {
return res.status(400).json({
success: false,
message: `${field} must be an array of strings.`,
})
}

updates[field] = cleanArray(body[field])
}
}

if (body.socialProfiles !== undefined) {
if (
!body.socialProfiles ||
typeof body.socialProfiles !== 'object' ||
Array.isArray(body.socialProfiles)
) {
return res.status(400).json({
success: false,
message: 'socialProfiles must be an object.',
})
}

updates.socialProfiles = body.socialProfiles
}

if (body.isActive !== undefined) {
if (typeof body.isActive !== 'boolean') {
return res.status(400).json({
success: false,
message: 'isActive must be a boolean.',
})
}

updates.isActive = body.isActive
}

if (!Object.keys(updates).length) {
return res.status(400).json({
success: false,
message: 'No valid fields provided for update.',
})
}

const business = await Business.findOneAndUpdate(
{
_id: businessId,
workspaceId: req.workspaceId,
},
{
$set: updates,
},
{
returnDocument: 'after',
runValidators: true,
}
)

if (!business) {
return res.status(404).json({
success: false,
message: 'Business not found.',
})
}

return res.status(200).json({
success: true,
message: 'Business updated successfully.',
data: business,
})
} catch (error) {
next(error)
}
}
