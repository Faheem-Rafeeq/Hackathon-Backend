import express from "express"
import cookieParser from "cookie-parser";
import cors from "cors";
const app = express()
import connectDB from "./src/db/index.js"
import userRoutes from "./src/routes/user.routes.js"
import reportRoutes from './src/routes/report.routes.js';


import dotenv from "dotenv"
dotenv.config()


app.use(cors());
app.use(express.json());
app.use(cookieParser());

app.get("/", (req, res) => {
    res.send("Hello World2!");
});

// routes
app.use("/api/auth", userRoutes);
app.use('/api/reports', reportRoutes);



connectDB()
    .then(() => {
        app.listen(process.env.PORT, () => {
            console.log(`⚙️  Server is running at port : ${process.env.PORT}`);
        });
    })
    .catch((err) => {
        console.log("MONGO DB connection failed !!! ", err);
    });