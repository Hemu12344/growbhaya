import {trialSiteOptions} from '../services/trialSite.js'
import {nearbyEnabled} from '../services/nearby.js'
import {newTerms} from '../services/verifiedTrial.js'
import {trialWriter} from '../services/trialWriter.js'
import {customerAccess} from '../services/customerAccess.js'
import {designAccess as actionDesignAccess,storeDesigner} from '../services/actionDesign.js'
import {firstChannelAllowed,firstProvider,firstWebsiteAllowed} from '../services/firstWebsite.js'
import {merchantHomeEnabled} from '../services/merchantHome.js'
import {studioOffer} from '../services/designStudio.js'
import {hasMarket} from '../services/localMarket.js'
import {activeWorkspace,loginMethods,mobileAccount} from '../services/loginIdentity.js'
import {enrollSignup,SignupCheckError,verificationStep} from '../services/registrationChecks.js'
import {extendedScanProviders} from '../services/aiSpend.js'
import {deskFeatures} from '../services/outcomeDesk.js'
import {reviewAvailable,reviewPilot} from '../services/copyReview.js'
import {modelChoices,publicChoice} from '../services/modelRouting.js'
import {websiteDraftProviders} from '../services/growthAdvisor.js'
import {shopBalance} from '../services/shopCredits.js'
import {briefProvider} from '../services/shopBrief.js'
import Business from '../models/Business.js'
import {ownerMembership,registrationFields,setupAllowed} from '../config/guidedRegistration.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {websiteTier} from '../services/premiumWebsite.js'
import {setupProvider} from '../services/setupAI.js'
import mongoose from 'mongoose'
import {issueMfaChallenge} from '../services/mfaSession.js'
import jwt from "jsonwebtoken";
import User from "../models/user.js";
import Workspace from "../models/workspace.js";

export const createToken = (user, workspaceId, {mfaVerified=false,authTime=Math.floor(Date.now()/1000)}={}) => {
if(user.mfaEnabled&&!mfaVerified)throw Error('Second factor required.')
const secret = process.env.JWT_SECRET

if (!secret || secret.length < 32) {
throw new Error('JWT_SECRET must contain at least 32 characters.')
}

return jwt.sign(
{
userId: user._id.toString(),
workspaceId: workspaceId.toString(),
tokenVersion: user.tokenVersion || 0,
mfa: Boolean(mfaVerified),
authTime,
},
secret,
{
expiresIn: process.env.JWT_EXPIRES_IN || '7d',
}
)
}


const safeUser = (user, workspaceRole) => ({
id: user._id,
name: user.name,
email: user.phoneVerifiedAt?'':user.email,
...(user.phoneVerifiedAt?{mobileVerified:true}:{}),
platformRole: user.platformRole,
emailVerified:Boolean(user.emailVerified),
verificationStep:verificationStep(user),
mfaEnabled:Boolean(user.mfaEnabled),
avatar:user.avatar||'',
workspaceRole,
});

const getWorkspaceResponse = (workspace) => ({
id: workspace._id,
name: workspace.name,
...(workspace.guidedStart?{guidedStart:workspace.guidedStart,guidedLanguage:workspace.guidedLanguage}:{}),
brandPhoto: workspace.brandPhoto||'',
plan: workspace.plan,
status: workspace.status,
trialDays:workspace.trialVersion==='verified-v2'?14:30,
trialStartsAt: workspace.trialStartsAt,
trialEndsAt: workspace.trialEndsAt,
paidEndsAt: workspace.paidEndsAt,
createdAt: workspace.createdAt,
});

export const register = async (req, res) => {
let workspace;

try {
const { name, email, password, workspaceName } = req.body || {};

if (
typeof name !== "string" ||
name.trim().length < 2 || name.trim().length > 100 ||
typeof email !== "string" || email.trim().length > 254 ||
!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
typeof password !== "string" ||
password.length < 8 || Buffer.byteLength(password, 'utf8') > 72
) {
return res.status(400).json({
success: false,
message: "Provide a valid name, email and password of at least 8 characters.",
});
}

if (
workspaceName !== undefined && workspaceName !== "" &&
(typeof workspaceName !== "string" ||
workspaceName.trim().length < 2 ||
workspaceName.trim().length > 100)
) {
return res.status(400).json({
success: false,
message: "Workspace name must contain 2 to 100 characters.",
});
}

const normalizedEmail = email.trim().toLowerCase();

const existingUser = await User.findOne({
email: normalizedEmail,
});

if (existingUser) {
return res.status(409).json({
success: false,
message: "An account with this email already exists.",
});
}

const signup=registrationFields(req.body?.signup)
if(!signup)return res.status(400).json({message:'Choose an available registration option.'})
let user, token
await mongoose.connection.transaction(async session => {
  workspace = new Workspace({...newTerms(),...signup,name:workspaceName?.trim() || (name.trim().slice(0,87) + "'s Workspace")})
  user = new User({name:name.trim(),email:normalizedEmail,password,memberships:[ownerMembership(workspace)]})
  workspace.owner=user._id
  await enrollSignup(req,user,workspace,session)
  token=createToken(user,workspace._id)
  await workspace.save({session})
  await user.save({session})
})
return res.status(201).json({
success: true,
message: "Account and workspace created successfully.",
data: {
token,
user: safeUser(user, "owner"),
workspace: getWorkspaceResponse(workspace),
},
});
} catch (error) {


if(error instanceof SignupCheckError)return res.status(error.status).json({code:error.code,message:error.message})
if (error.code === 11000) {
return res.status(409).json({
success: false,
message: "An account with this email already exists.",
});
}

console.error("Registration error:", error);

return res.status(500).json({
success: false,
message: "Account registration failed.",
});
}
};

export const login = async (req, res) => {
try {
const {email,password,workspaceId,phone}=req.body||{}
const byPhone=typeof phone==='string'&&/^[6-9]\d{9}$/.test(phone)&&email===undefined
if ((!byPhone&&(typeof email!=='string'||!email.trim()||phone!==undefined))||
    typeof password!=='string'||!password) {
  return res.status(400).json({success:false,message:'Email or mobile and password are required.'})
}
const query=byPhone?(loginMethods(req).mobile?await mobileAccount(phone):null):{email:email.trim().toLowerCase()}
const user=query&&await User.findOne(query).select('+password')

if (
!user || user.phoneVerifiedAt ||
user.status !== "active" ||
!(await user.comparePassword(password))
) {
return res.status(401).json({
success: false,
message: "Invalid email or password.",
});
}

const membership=await activeWorkspace(user,workspaceId)

if (!membership) {
return res.status(403).json({
success: false,
message: "No active workspace access found.",
});
}

const workspace = await Workspace.findOne({
_id: membership.workspace,
status: "active",
});

if (!workspace) {
return res.status(403).json({
success: false,
message: "Workspace is unavailable.",
});
}

if(user.mfaEnabled){
  res.set('Cache-Control','no-store')
  return res.json({success:true,data:await issueMfaChallenge(user,workspace._id)})
}
user.lastLoginAt = new Date();
await user.save();

const token = createToken(user, workspace._id);

return res.status(200).json({
success: true,
message: "Login successful.",
data: {
token,
user: safeUser(user, membership.role),
workspace: getWorkspaceResponse(workspace),
},
});
} catch (error) {
console.error("Login error:", error);

return res.status(500).json({
success: false,
message: "Login failed.",
});
}
};

async function setupFeatures(req) {
  if (req.workspaceRole !== 'owner') return {}
  const adaptive=setupAllowed(req,true)
  if (!adaptive&&!setupAllowed(req)) return {}
  const {key,model}=setupProvider()
  const existing=await Business.exists({workspaceId:req.workspaceId})
  if(existing && adaptive && req.workspace.guidedStart)return {}
  const channel=existing&&req.workspace.guidedStart==='local'?(await Business.findOne({_id:existing._id,workspaceId:req.workspaceId}).select('entryChannel').lean())?.entryChannel:undefined
  const websiteOnly=channel==='website'
  const entry={orders:!websiteOnly&&websiteTier(req.workspace)==='advanced',...(channel?{channel}:{}),nearby:nearbyEnabled(req),...(!websiteOnly&&merchantHomeEnabled(req)?{merchantHome:true}:{}),...(!websiteOnly&&hasMarket(req.workspace)?{market:true}:{}),first:!existing,adaptive:!req.workspace.mobileLocal && !existing && !req.dashboardAccess && adaptive}
  if(actionDesignAccess(req))entry.actionDesign={provider:firstProvider(req)}
  const trialSite=channel==='website'&&trialSiteOptions(req)[0]
  if(trialSite)entry.trialSite=publicChoice(trialSite)
  if(channel!=='work'&&channel!=='website'&&storeDesigner(req))entry.storeDesign={options:(modelChoices(req,'store')||[]).map(publicChoice)}
  if(firstWebsiteAllowed(req)){
    if(process.env.LOCAL_COVER_PREVIEW==='true')entry.coverPreview=true
    if(!existing)entry.firstWebsite={provider:firstProvider(req),...(firstChannelAllowed(req)?{channelChoice:true}:{}),
      ...(process.env.LOCAL_QUICK_ENQUIRY==='true'&&websiteTier(req.workspace)==='basic'?{quickEnquiry:true}:{})}
    if(entry.market)entry.siteToStore=true
  }
  if(!simpleSetupEnabled(req.workspaceId))return {simpleSetup:entry}
  const designs=studioOffer(req)
  const offered=modelChoices(req,'website')
  const writerConfig=offered===null?websiteDraftProviders()[0]:offered.find(x=>!designs||designs.providers.includes(x.provider))
  const onboarding=modelChoices(req,'setup')
  const copyReview=reviewPilot(req.workspaceId)
  const writer=(!copyReview||reviewAvailable(req,writerConfig))?writerConfig?.provider:undefined
  return {simpleSetup:{
    ...entry,
    ...(copyReview?{copyReview:true}:{}),
    credits:await shopBalance(req.workspace),
    websiteAI:websiteTier(req.workspace)!=='basic'&&(!designs||designs.providers.includes(writer))?writer:undefined,
    designs,
    designAI:!designs&&req.dashboardAccess?briefProvider()?.provider:undefined,
    brief:!existing?briefProvider()?.provider:undefined,
    ...(writer&&writerConfig?.version?{writerChoice:publicChoice(writerConfig)}:{}),
    ...(onboarding?.length?{setupChoice:publicChoice(onboarding[0])}:{}),
    ai:onboarding===null?Boolean(key&&model):Boolean(onboarding.length),
  }}
}

export const getMe = async (req, res) => {
try {
const membership = req.user.memberships.find(
(item) =>
item.workspace.toString() === req.workspaceId.toString() &&
item.status === "active"
);

if (!membership) {
return res.status(403).json({
success: false,
message: "Active workspace membership not found.",
});
}

return res.status(200).json({
success: true,
data: {
user: safeUser(req.user, membership.role),
workspace: {
  ...getWorkspaceResponse(req.workspace),
  access:customerAccess(req),
  trialWriter:Boolean(trialWriter(req)),
  ...await setupFeatures(req),
  ...await deskFeatures(req),
  extraScanProviders:extendedScanProviders(req.workspaceId),
  advancedAccess:req.dashboardAccess,
},
},
});
} catch (error) {
console.error("Get profile error:", error);

return res.status(500).json({
success: false,
message: "Failed to retrieve account.",
});
}
};


export const updateProfile = async (req, res) => {
try {
const { name } = req.body || {}

if (
typeof name !== 'string' ||
name.trim().length < 2 ||
name.trim().length > 100
) {
return res.status(400).json({
success: false,
message: 'Name must contain 2 to 100 characters.',
})
}

const membership = req.user.memberships.find(
(item) =>
item.workspace.toString() === req.workspaceId.toString() &&
item.status === 'active'
)

if (!membership) {
return res.status(403).json({
success: false,
message: 'Active workspace membership not found.',
})
}

req.user.name = name.trim()

await req.user.save()

return res.status(200).json({
success: true,
message: 'Profile updated successfully.',
data: {
user: safeUser(req.user, membership.role),
},
})
} catch (error) {
console.error('Profile update error:', error)

return res.status(500).json({
success: false,
message: 'Profile update failed.',
})
}
}




export const changePassword = async (req, res) => {
try {
const { currentPassword, newPassword, confirmPassword } = req.body || {}

if (
typeof currentPassword !== 'string' ||
typeof newPassword !== 'string' ||
typeof confirmPassword !== 'string'
) {
return res.status(400).json({
success: false,
message: 'All password fields are required.',
})
}

if (newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
return res.status(400).json({
success: false,
message: 'New password must contain at least 8 characters and at most 72 UTF-8 bytes.',
})
}

if (newPassword !== confirmPassword) {
return res.status(400).json({
success: false,
message: 'New password and confirmation do not match.',
})
}

const user = await User.findById(req.user._id).select('+password')

if (!user || user.status !== 'active') {
return res.status(404).json({
success: false,
message: 'User account not found.',
})
}

const passwordMatches = await user.comparePassword(currentPassword)

if (!passwordMatches) {
return res.status(400).json({
success: false,
message: 'Current password is incorrect.',
})
}

const samePassword = await user.comparePassword(newPassword)

if (samePassword) {
return res.status(400).json({
success: false,
message: 'New password must be different from current password.',
})
}

user.password = newPassword
user.tokenVersion = (user.tokenVersion || 0) + 1

await user.save()

return res.status(200).json({
success: true,
message: 'Password changed successfully. Please log in again.',
})
} catch (error) {
console.error('Password change error:', error)

return res.status(500).json({
success: false,
message: 'Password change failed.',
})
}
}

export const listMyWorkspaces = async (req,res) => {
  const memberships=req.user.memberships.filter(m=>m.status==='active')
  const workspaces=await Workspace.find({_id:{$in:memberships.map(m=>m.workspace)},status:'active'}).select('name plan status paidEndsAt trialEndsAt').lean()
  res.json({success:true,data:workspaces.map(w=>({...w,id:w._id,role:memberships.find(m=>String(m.workspace)===String(w._id)).role}))})
}
export const switchWorkspace = async (req,res) => {
  const {workspaceId}=req.body||{}
  if(typeof workspaceId!=='string'||!mongoose.isValidObjectId(workspaceId)) return res.status(400).json({success:false,message:'Invalid workspace ID.'})
  const membership=req.user.memberships.find(m=>String(m.workspace)===workspaceId&&m.status==='active')
  if(!membership) return res.status(403).json({success:false,message:'No access to this workspace.'})
  const workspace=await Workspace.findOne({_id:workspaceId,status:'active'})
  if(!workspace) return res.status(404).json({success:false,message:'Workspace not available.'})
  res.json({success:true,data:{token:createToken(req.user,workspace._id,{mfaVerified:req.mfaVerified,authTime:req.authTime??null}),user:safeUser(req.user,membership.role),workspace:getWorkspaceResponse(workspace)}})
}


// Token versions are checked on every protected request, across all workspaces.
export const logoutAllDevices = async (req, res) => {
  const result = await User.updateOne({ _id: req.user._id, status: 'active' }, { $inc: { tokenVersion: 1 } })
  if (!result.matchedCount) return res.status(404).json({ success: false, message: 'Account unavailable.' })
  res.json({ success: true, message: 'All sessions revoked. Sign in again.' })
}

