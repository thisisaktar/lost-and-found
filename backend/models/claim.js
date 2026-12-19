const mongoose = require("mongoose");

const claimSchema = new mongoose.Schema({
    itemId : {
        type :mongoose.Schema.Types.ObjectId,
        ref:"items",
        required:true,

    },
    claimantId : {
        type:mongoose.Schema.Types.ObjectId,
        ref:"users",
        required:true,

    },
    reporterId : {
        type:mongoose.Schema.Types.ObjectId,
        ref:"users",
        required:true,

    
    },
    message:{
        type:String,
        required:true,
        trim:true,
        minlength:10,
        maxlength:500,
    },
    status:{
        type:String,
        enum:["pending","approved","rejected"],
        default:"pending",
    },

    
},
{timestamps:true}

);

claimSchema.index(
    {itemId:1,claimantId:1},
    {
        unique:true,
        partialFilterExpression:{status:"pending"},
    },
);

module.exports = mongoose.model("claims",claimSchema);


