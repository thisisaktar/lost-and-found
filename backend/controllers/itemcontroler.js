const items = require("../models/items")
const mongoose = require("mongoose");

const createItem = async (request,response)=>{
    try{
        const {
            title,
            description,
            category,
            location,
            imgUrl,
            contactInfo,
            status = "lost"
        } = request.body;

        if (!["lost", "found"].includes(status)) {
            return response.status(400).json({
                message: "Item status must be lost or found",
            });
        }

        const newItem = new items({
            title,
            description,
            category,
            location,
            imgUrl,
            contactInfo,
            status,
            reportedId:request.user.id
        });

        const saveItem = await newItem.save();
        response.status(201).json(saveItem);
    }catch(e){
        response.status(500).json(e.message)
    }
}


const getItemById = async (request,response)=>{
    
    try{
        const {id} = request.params;
        if(!mongoose.isValidObjectId(id)){
            return response.status(400).json({message:"not a valid id"})
        }
        const data = await items.findById(id).select("-contactInfo");
        if(!data){
            return response.status(404).json({message : "user not found"});

        }
        return response.status(200).json(data);
        

    }catch(e){
        return response.status(500).json(e.message);
    }
}

const updateItem = async (request,response)=>{
    try{
        const {id} = request.params;
        const updatedItem = await items.findOneAndUpdate(
            {_id:id, reportedId:request.user.id, status:{$ne:"claimed"}},
            {$set :request.body},
            {
                new:true,
                runValidators:true
            }

        );

        if(!updatedItem){
            return response.status(404).json({
                message:"item not found"
            })
        }

        response.status(200).json({
            message:"item updated successfully",
            items:updatedItem
        })
    }catch(e){
        return response.status(500).json(e.message)
    }

}

const deleteUser = async (request,response)=>{
    try{
        const {id} = request.params;
        const deletedUser = await items.findOneAndDelete({
            _id:id,
            reportedId:request.user.id
        });

        if(!deletedUser){
            return response.status(404).json({
                message:"user not found"
            })
        }

        response.status(200).json({message:"item deleted successfully"})
    }catch(e){
        response.status(500).json(e.message);
    }
}


const getItemByCategory = async (request,response)=>{
    try{
        const {category} = request.query;

        const filter = {};

        if(category){
            filter.category = category;
        }
        const filterItem = await items.find(filter).select("-contactInfo");
        response.status(200).json({
            count: filterItem.length,
            filterItem
        })

    }catch(e){
        response.status(500).json(e.message);
    }
}


module.exports = {createItem ,getItemById,updateItem,deleteUser,getItemByCategory}