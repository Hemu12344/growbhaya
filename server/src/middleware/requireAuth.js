import {activateTrial} from '../services/verifiedTrial.js'
import {verificationStep} from '../services/registrationChecks.js'
import {mobilePilot} from '../config/mobileSignup.js'
import {withSpendWorkspace} from '../services/aiSpend.js'
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/user.js";
import Workspace from "../models/workspace.js";

const requireAuth = async (req, res, next) => {
try {
const authorization = req.headers.authorization;

if (!authorization || !authorization.startsWith("Bearer ")) {
return res.status(401).json({
success: false,
message: "Authentication required.",
});
}

const token = authorization.slice(7).trim();

if (!token) {
return res.status(401).json({
success: false,
message: "Authentication token is missing.",
});
}

const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
throw new Error("JWT_SECRET is missing or invalid.");
}

const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });

if (
!decoded.userId ||
!decoded.workspaceId ||
!mongoose.Types.ObjectId.isValid(decoded.userId) ||
!mongoose.Types.ObjectId.isValid(decoded.workspaceId)
) {
return res.status(401).json({
success: false,
message: "Invalid authentication token payload.",
});
}

const user = await User.findOne({
_id: decoded.userId,
status: "active",
memberships: {
$elemMatch: {
workspace: decoded.workspaceId,
status: "active",
},
},
});

if (!user) {
return res.status(401).json({
success: false,
message: "User account or workspace membership is unavailable.",
});
}

if ((decoded.tokenVersion ?? 0)!==(user.tokenVersion ?? 0))
 return res.status(401).json({message:'Session expired. Please sign in again.'})
if(user.mfaEnabled&&decoded.mfa!==true)return res.status(401).json({message:'Second factor required. Sign in again.'})
req.mfaVerified=decoded.mfa===true
req.authTime=Number.isSafeInteger(decoded.authTime)?decoded.authTime:null
const endpoint=req.baseUrl+req.path
if (user.phoneVerifiedAt && !mobilePilot())
 return res.status(403).json({code:'MOBILE_UNAVAILABLE'})
const pending=verificationStep(user)
if (pending==='phone'&&!['/api/auth/me','/api/auth/logout-all','/api/auth/mobile/member/send','/api/auth/mobile/member/verify'].includes(endpoint))
 return res.status(403).json({code:'MOBILE_REQUIRED',message:'Verify your mobile number to continue.'})
if (pending==='email' && !['/api/auth/me','/api/auth/logout-all','/api/account/verify','/api/account/otp'].includes(endpoint))
 return res.status(403).json({message:'Verify your email before accessing this workspace.',code:'EMAIL_REQUIRED'})
const membership = user.memberships.find(
(item) =>
item.workspace.toString() === decoded.workspaceId &&
item.status === "active"
);

if (!membership) {
return res.status(403).json({
success: false,
message: "Active workspace membership required.",
});
}

const workspace = await Workspace.findOne({
_id: decoded.workspaceId,
status: "active",
});

if (!workspace || (user.phoneVerifiedAt && (!workspace.mobileLocal || membership.role!=='owner' ||
    String(workspace.owner)!==String(user._id) || user.platformRole!=='user'))) {
return res.status(403).json({
success: false,
message: "Workspace is unavailable.",
});
}

req.user = user;
try{req.workspace=await activateTrial(workspace,user,membership.role)}
catch(err){
 if(err.code===11000)return res.status(409).json({message:'A trial has already been activated. Please contact support.'})
 return res.status(503).json({message:'Could not verify trial status. Retry in a moment.'})
}
req.workspaceId = workspace._id;
req.workspaceRole = membership.role;
req.dashboardAccess = membership.advancedDashboard;

return withSpendWorkspace(req.workspaceId,next);
} catch (error) {
if (error.name === "TokenExpiredError") {
return res.status(401).json({
success: false,
message: "Session expired. Please log in again.",
});
}

if (error.name === "JsonWebTokenError") {
return res.status(401).json({
success: false,
message: "Invalid authentication token.",
});
}

console.error(JSON.stringify({ event: "auth_verification_error", requestId: req.requestId }));

return res.status(500).json({
success: false,
message: "Authentication verification failed.",
});
}
};

export default requireAuth;
 	 
