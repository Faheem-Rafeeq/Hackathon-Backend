import User from "../models/users.model.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

// Tokens
const generateAccessToken = (user) => {
    return jwt.sign({ 
        userId: user._id,
        email: user.email 
    }, process.env.ACCESS_JWT_SECRET, {
        expiresIn: "6h",
    });
};

const generateRefreshToken = (user) => {
    return jwt.sign({ 
        userId: user._id,
        email: user.email 
    }, process.env.REFRESH_JWT_SECRET, {
        expiresIn: "7d",
    });
};

// Signup
const registerUser = async (req, res) => {
    try {
        const { username, email, password } = req.body;
        
        // Validation
        if (!username) return res.status(400).json({ success: false, message: "Username is required" });
        if (!email) return res.status(400).json({ success: false, message: "Email is required" });
        if (!password) return res.status(400).json({ success: false, message: "Password is required" });

        // Check if user already exists
        const existingUser = await User.findOne({ 
            $or: [
                { email: email.toLowerCase() },
                { username: username }
            ]
        });
        
        if (existingUser) {
            return res.status(400).json({ 
                success: false, 
                message: "User with this email or username already exists" 
            });
        }

        // Create new user
        const newUser = await User.create({
            username,
            email: email.toLowerCase(),
            password
        });

        // Generate tokens
        const accessToken = generateAccessToken(newUser);
        const refreshToken = generateRefreshToken(newUser);

        // Set refresh token as HTTP-only cookie
        res.cookie("refreshToken", refreshToken, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        // Return success response
        res.status(201).json({
            success: true,
            message: "User registered successfully",
            accessToken,
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email
            }
        });

    } catch (error) {
        console.error("Registration error:", error);
        
        // Handle validation errors
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                message: messages.join(', ')
            });
        }
        
        // Handle duplicate key error
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "User with this email or username already exists"
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Login
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({ 
                success: false, 
                message: "Email and password are required" 
            });
        }

        // Find user by email
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(401).json({ 
                success: false, 
                message: "Invalid email or password" 
            });
        }

        // Check password
        if (!user.password || typeof user.password !== "string") {
            return res.status(500).json({ 
                success: false, 
                message: "User password is invalid" 
            });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ 
                success: false, 
                message: "Invalid email or password" 
            });
        }

        // Generate tokens
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        // Set refresh token as HTTP-only cookie
        res.cookie("refreshToken", refreshToken, { 
            httpOnly: true, 
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        // Return success response
        res.json({
            success: true,
            message: "Login successful",
            accessToken,
            user: {
                id: user._id,
                username: user.username,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Logout 
const logoutUser = async (req, res) => {
    res.clearCookie("refreshToken");
    res.json({ 
        success: true,
        message: "User logged out successfully" 
    });
};

// Refresh Token
const refreshToken = async (req, res) => {
    try {
        const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
        
        if (!refreshToken) {
            return res.status(401).json({ 
                success: false, 
                message: "No refresh token found" 
            });
        }

        // Verify refresh token
        const decodedToken = jwt.verify(refreshToken, process.env.REFRESH_JWT_SECRET);
        
        // Find user by email from token
        const user = await User.findOne({ email: decodedToken.email });
        if (!user) {
            return res.status(404).json({ 
                success: false, 
                message: "Invalid token" 
            });
        }

        // Generate new access token
        const newAccessToken = generateAccessToken(user);
        
        res.json({ 
            success: true,
            message: "Access token generated successfully", 
            accessToken: newAccessToken 
        });

    } catch (error) {
        console.error("Refresh token error:", error);
        
        if (error.name === 'JsonWebTokenError') {
            return res.status(403).json({ 
                success: false, 
                message: "Invalid refresh token" 
            });
        }
        
        if (error.name === 'TokenExpiredError') {
            return res.status(403).json({ 
                success: false, 
                message: "Refresh token expired" 
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Authenticate User Middleware
const authenticateUser = async (req, res, next) => {
    try {
        const authHeader = req.headers["authorization"];
        const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN
        
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: "Access token required" 
            });
        }

        jwt.verify(token, process.env.ACCESS_JWT_SECRET, async (err, decoded) => {
            if (err) {
                return res.status(403).json({ 
                    success: false, 
                    message: "Invalid or expired token" 
                });
            }
            
            // Find user and attach to request
            const user = await User.findById(decoded.userId).select('-password');
            if (!user) {
                return res.status(404).json({ 
                    success: false, 
                    message: "User not found" 
                });
            }
            
            req.user = user;
            next();
        });

    } catch (error) {
        console.error("Authentication error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export { 
    registerUser, 
    loginUser, 
    logoutUser, 
    refreshToken, 
    authenticateUser 
}; 