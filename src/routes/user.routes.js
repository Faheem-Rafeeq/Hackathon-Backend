import express from "express"
import {
    loginUser,
    logoutUser,
    refreshToken,
    registerUser,


} from "../controllers/users.controllers.js"


const router = express.Router()

router.post("/signup" , registerUser);
router.post("/login" , loginUser);
router.post("/logout" , logoutUser);
router.post("/refresh-token", refreshToken);

export default router;