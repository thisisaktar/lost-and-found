const mongoose = require("mongoose");

const dbConnect = async ()=>{
    try{
        await mongoose.connect(process.env.dbs_url);
        console.log("database connect successfully");
    } catch(e){
        console.log(e.message);
        process.exit(1);
    }
};
module.exports = dbConnect;