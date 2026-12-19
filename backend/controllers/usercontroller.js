const users = require("../models/user");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");


const createUser = async (request,response)=>{
    try{
        
        const {name,email,password} = request.body;
        const duplicateUser = await users.findOne({email});

        if(duplicateUser){
            return response.status(400).json({message:"user alreay exists"})
        }
        if(!name || !email || !password){
            return response.status(400).json({
                message:"need name email and password all"
            })
        }
        const hashedPassword = await bcrypt.hash(password,10);
        const newUser = new users({
            name,
            email,
            password:hashedPassword
        })
        const saveUser = await newUser.save();
        response.status(201).json({
            message:"user register successsfull",
            user:{
                id:saveUser._id,
                name:saveUser.name,
                email:saveUser.email
            }
        });
    }catch(e){
        response.status(500).json(e.message)
    }
    
    

}

const loginUser = async (request,response)=>{
    try{
        const {email,password} = request.body;
        const user = await users.findOne({email});

        if(!user){
            return response.status(400).json({message :"Invalid credentials"})
        }

        const passwordMatched = await bcrypt.compare(password,user.password);

        if(!passwordMatched){
            return response.status(400).json({message:"invalid credentials"})
        }
        const token = jwt.sign(
            {id:user._id},
            process.env.jwt_secret,
            {expiresIn :"1d"}
        )
        return response.status(200).json({
            message:"login sexcessfull",
            token
        })
    }catch(e){
        response.status(500).json(e.message);
    }
}

module.exports = {createUser,loginUser};