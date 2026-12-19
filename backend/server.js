require("dotenv").config();
const express = require("express");
const dbConnect = require("./config/db.js");
const itemRouter = require("./routes/itemRoutes.js");
const userRouter = require("./routes/userRoutes.js");
const claimRouter = require("./routes/claimRoutes.js")
const cors = require("cors");

const app = express();
app.use(express.json());

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Origin is not allowed by CORS"));
    },
}));

app.use("/api/items",itemRouter)
app.use("/api/users",userRouter)
app.use("/api/claims",claimRouter)

const runServer = async ()=>{
    await dbConnect();

    app.listen(process.env.PORT || 5000, ()=>{
        console.log("the server is running")
    })
}
runServer();