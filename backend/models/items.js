const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({
    title :{
        type:String,
        required:true,
    },
    description :{
        type:String,
        required:true,
    },
    category:{
        type:String,
        required:true,
        enum:[
        "ID Card",
        "Bag",
        "Bottle",
        "Watch",
        "Charger",
        "Electronics",
        "Books",
        "Keys",
        "Wallet",
        "Clothing",
        "Other"
        ]
    },
    status:{
        type:String,
        enum:["lost","found","claimed"],
        default:"lost",
    },
    location:{
        type:String,
        required:true,
    },
    imgUrl:{
        type:String,
        required:true,
    },
    contactInfo:{
        type:String,
        required:true,
    },
    reportedId:{
        type :mongoose.Schema.Types.ObjectId,
        ref:"users"
    }
    
})
module.exports = mongoose.model("items",itemSchema);
